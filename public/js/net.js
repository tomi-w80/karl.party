// WebSocket mit automatischem Wiederverbinden.
export class Net {
  constructor(onmsg, onstatus) { this.onmsg = onmsg; this.onstatus = onstatus; this.queue = []; this.tries = 0; this.hello = null; this.open(); }

  open() {
    clearTimeout(this.t);
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.tries = 0;
      const back = this.hello?.();
      if (back) ws.send(JSON.stringify(back));
      for (const m of this.queue.splice(0)) ws.send(m);
      this.onstatus(true);
      this.beat = setInterval(() => {
        if (this.wait) { ws.close(); return; }
        this.wait = true;
        ws.send('{"t":"ping"}');
      }, 6000);
    };
    ws.onmessage = (e) => { this.wait = false; const m = JSON.parse(e.data); if (m.t !== 'pong') this.onmsg(m); };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      clearInterval(this.beat); this.wait = false;
      if (this.stopped) return;
      this.onstatus(false);
      this.t = setTimeout(() => this.open(), Math.min(4000, 300 * 2 ** this.tries++));
    };
  }

  /** Beim Aufwecken des Handys sofort neu verbinden statt zu warten. */
  wake() { if (!this.stopped && this.ws.readyState > 1) { this.tries = 0; this.open(); } }
  stop() { this.stopped = true; this.ws.close(); }

  send(m, queue = false) {
    const s = JSON.stringify(m);
    if (this.ws.readyState === 1) this.ws.send(s);
    else if (queue) this.queue.push(s);
  }
}
