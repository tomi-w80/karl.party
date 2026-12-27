// Fragt vor einem Update nach, ob gerade jemand spielt. Watchtower ruft das im Container auf:
// Ende mit 75 heißt „jetzt nicht, später noch einmal“, 0 heißt „gerade frei“.
const url = `http://127.0.0.1:${Number(process.env.PORT) || 3000}/health`;
try {
  const { rooms } = await (await fetch(url, { signal: AbortSignal.timeout(4000) })).json();
  if (rooms > 0) { console.log(`Update verschoben: ${rooms} ${rooms === 1 ? 'Raum ist' : 'Räume sind'} offen.`); process.exit(75); }
} catch { /* Antwortet der Server nicht, darf das Update ihn ersetzen. */ }
process.exit(0);
