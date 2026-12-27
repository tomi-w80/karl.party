// HTTP-Server (statische Dateien, Profilbilder) und WebSocket-Einstieg.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { createHash, randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from './room.js';
import { legalPages } from './legal.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gz = promisify(gzip);
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 100;
const MAX_AVATAR = 400 * 1024;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
// Nur diese Dateien aus node_modules werden ausgeliefert.
const VENDOR = {
  '/vendor/three.module.js': 'three/build/three.module.js',
  '/vendor/three.core.js': 'three/build/three.core.js',
  '/vendor/qrcode.mjs': 'qrcode-generator/dist/qrcode.mjs',
  '/vendor/chango.woff2': '@fontsource/chango/files/chango-latin-400-normal.woff2',
  '/vendor/rubik.woff2': '@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2',
};
const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'";

const files = new Map();
async function loadFile(abs) {
  const st = await stat(abs);
  if (!st.isFile()) throw new Error('keine Datei');
  const hit = files.get(abs);
  if (hit && hit.m === st.mtimeMs) return hit;
  const body = await readFile(abs), ext = path.extname(abs);
  const f = {
    m: st.mtimeMs, body, type: TYPES[ext] || 'application/octet-stream', etag: `"${createHash('sha1').update(body).digest('base64url')}"`,
    zip: ['.woff2', '.png', '.webp'].includes(ext) ? null : await gz(body, { level: 9 }),
  };
  files.set(abs, f);
  return f;
}

function resolvePath(url) {
  if (VENDOR[url]) return path.join(ROOT, 'node_modules', VENDOR[url]);
  if (url === '/' || /^\/[A-Za-z]{4}$/.test(url)) return path.join(ROOT, 'public/index.html');
  const base = url.startsWith('/shared/') ? ROOT : path.join(ROOT, 'public');
  const abs = path.normalize(path.join(base, url));
  const allowed = url.startsWith('/shared/') ? path.join(ROOT, 'shared') : path.join(ROOT, 'public');
  return abs.startsWith(allowed + path.sep) ? abs : null;
}

function sniff(b) {
  if (b.length > 100 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 100 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 100 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function createApp({ speed = 1, operator } = {}) {
  const rooms = new Map(), legal = legalPages(operator);

  const newCode = () => {
    const abc = 'ABCDEFGHKLMNPRSTUVWXYZ';
    for (;;) {
      const c = Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join('');
      if (!rooms.has(c)) return c;
    }
  };

  const server = http.createServer(async (req, res) => {
    const head = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
    const fail = (c, t) => { res.writeHead(c, { ...head, 'Content-Type': 'text/plain; charset=utf-8' }); res.end(t); };
    try {
      let url;
      try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return fail(400, 'Ungültige Adresse'); }
      if (url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true, rooms: rooms.size })); }

      const av = url.match(/^\/avatar\/([A-Z]{4})\/([0-9a-f]{8})$/);
      if (av) {
        const room = rooms.get(av[1]);
        if (!room) return fail(404, 'Raum nicht gefunden');
        if (req.method === 'POST' || req.method === 'DELETE') {
          // Eigenes Bild, oder die Spielleitung ändert ein fremdes.
          const token = req.headers['x-token'];
          const who = typeof token === 'string' && room.players.find((p) => !p.bot && p.token === token);
          if (!who || (who.id !== av[2] && who.id !== room.hostId) || !room.player(av[2])) return fail(403, 'Das darfst du nicht ändern');
          if (req.method === 'DELETE') { room.setAvatar(av[2], null); return fail(200, 'ok'); }
          const parts = []; let size = 0;
          for await (const c of req) { size += c.length; if (size > MAX_AVATAR) { res.setHeader('Connection', 'close'); return fail(413, 'Das Bild ist zu groß'); } parts.push(c); }
          const buf = Buffer.concat(parts), type = sniff(buf);
          if (!type) return fail(415, 'Dieses Bildformat geht nicht');
          room.setAvatar(av[2], buf, type);
          return fail(200, 'ok');
        }
        const a = room.avatars.get(av[2]);
        if (!a) return fail(404, 'Kein Bild');
        res.writeHead(200, { ...head, 'Content-Type': a.type, 'Cache-Control': 'private, max-age=3600' });
        return res.end(a.buf);
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'Nicht erlaubt');
      const text = legal.get(url.replace(/\/$/, ''));
      if (text) { res.writeHead(200, { ...head, 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache', 'Content-Security-Policy': CSP }); return res.end(req.method === 'HEAD' ? undefined : text); }
      const abs = resolvePath(url);
      if (!abs) return fail(404, 'Nicht gefunden');
      let f;
      try { f = await loadFile(abs); } catch { return fail(404, 'Nicht gefunden'); }
      const h = { ...head, 'Content-Type': f.type, ETag: f.etag, 'Cache-Control': url.startsWith('/vendor/') ? 'public, max-age=86400' : 'no-cache', Vary: 'Accept-Encoding' };
      if (f.type.startsWith('text/html')) h['Content-Security-Policy'] = CSP;
      if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, h); return res.end(); }
      const zip = f.zip && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
      if (zip) h['Content-Encoding'] = 'gzip';
      const body = zip ? f.zip : f.body;
      h['Content-Length'] = body.length;
      res.writeHead(200, h);
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch (err) {
      console.error('HTTP-Fehler:', err);
      if (!res.headersSent) fail(500, 'Serverfehler'); else res.end();
    }
  });

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });
  wss.on('connection', (ws) => {
    const conn = {
      room: null, pid: null,
      send: (s) => { if (ws.readyState === 1 && ws.bufferedAmount < 1e6) ws.send(s); },
      close: () => ws.close(),
    };
    let budget = 120, last = Date.now();
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('close', () => conn.room?.detach(conn));
    ws.on('message', (raw) => {
      const now = Date.now();
      budget = Math.min(120, budget + (now - last) * 0.06); last = now;
      if (--budget < 0) return;
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try {
        if (m.t === 'ping') return conn.send(JSON.stringify({ t: 'pong', c: m.c }));
        if (conn.room) {
          if (m.t === 'leave') { const r = conn.room, pid = conn.pid; r.detach(conn); if (pid) { r.removePlayer(pid); r.sync(); } return; }
          return conn.room.handle(conn, m);
        }
        const err = (text, code) => conn.send(JSON.stringify({ t: 'err', text, code }));
        if (m.t === 'create') {
          if (rooms.size >= MAX_ROOMS) return err('Gerade sind alle Räume belegt. Versuch es später noch einmal.');
          const room = new Room(newCode(), { speed });
          let p;
          if (m.save) { // gespeicherte Partie fortsetzen
            if (!room.load(m.save)) return err('Dieser Spielstand lässt sich nicht mehr lesen.', 'badsave');
            p = room.claim(room.players[m.seat]?.id, m.name) ?? room.claim(room.seats[0].id, '');
          } else p = room.addPlayer({ name: m.name, color: m.color }).player;
          rooms.set(room.code, room);
          if (m.training === true && !m.save) { room.play = 'frei'; for (let i = 0; i < 3; i++) room.addPlayer({ bot: true }); }
          room.attach(conn, p.id);
          if (m.training === true && !m.save) room.start();
          return;
        }
        const room = rooms.get(String(m.code || '').toUpperCase());
        if (!room) return err('Diesen Raum gibt es nicht. Stimmt der Code?', 'noroom');
        if (m.t === 'peek') return conn.send(JSON.stringify({ t: 'peek', code: room.code, phase: room.phase, colors: room.players.map((p) => p.color), seats: room.saved && room.phase === 'lobby' ? room.seats : undefined }));
        if (m.t === 'watch') return room.attach(conn, null);
        if (m.t === 'resume') {
          const p = room.players.find((q) => !q.bot && q.token === m.token);
          return p ? room.attach(conn, p.id) : err('Dein Platz ist nicht mehr da.', 'noseat');
        }
        if (m.t === 'join') {
          if (room.phase !== 'lobby') return err('Hier wird schon gespielt. Du kannst zuschauen und bei der nächsten Partie einsteigen.', 'running');
          if (room.saved) {
            const p = room.claim(m.seat, m.name);
            return p ? room.attach(conn, p.id) : err('Das ist eine gespeicherte Partie. Such dir deinen Platz aus.', 'seat');
          }
          const r = room.addPlayer({ name: m.name, color: m.color });
          return r.error ? err(r.error, 'full') : room.attach(conn, r.player.id);
        }
      } catch (e) { console.error('Fehler bei Nachricht', m.t, e); }
    });
  });

  const beat = setInterval(() => {
    for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
    for (const [code, r] of rooms) if (!r.conns.size && Date.now() - r.lastSeen > 15 * 60e3) { r.destroy(); rooms.delete(code); }
  }, 15000);
  beat.unref();

  return { server, rooms, close: () => { clearInterval(beat); for (const r of rooms.values()) r.destroy(); wss.close(); for (const c of wss.clients) c.terminate(); server.close(); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const app = createApp();
  app.server.listen(port, () => console.log(`Karl Party läuft auf Port ${port}`));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { app.close(); setTimeout(() => process.exit(0), 300).unref(); });
}
