// GET /api/sentiment?wertpapier=&von=&bis=: Kennzahlen für das Dashboard (LF-13 bis LF-16, Pflichtenheft v0.4 Kap. 6.5).
import { holeBenutzerId } from '../lib/benutzer.js';
import { ohneBenutzer } from '../lib/datenbank.js';
import { leseAuswahl } from '../lib/eingabe.js';
import { berechneSentiment } from '../lib/sentiment.js';
import { holeWertpapier } from '../lib/wertpapier.js';

export async function sentiment(request) {
  await holeBenutzerId(request); // prüft Anmeldung und Sperre
  const { ticker, von, bis } = leseAuswahl(request);
  const antwort = await ohneBenutzer(async (anfrage) =>
    berechneSentiment(anfrage, await holeWertpapier(anfrage, ticker), von, bis));
  return { status: 200, jsonBody: antwort, headers: { 'Cache-Control': 'no-store' } };
}
