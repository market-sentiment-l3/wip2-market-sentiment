// GET /api/methodik: Datenquellen und Analyseweg (LF-14, LF-26, Pflichtenheft v0.4 Kap. 6.4).
//
// Liefert Quellen mit letztem Import, Verfahren, Version, Schwellen, Gewichtung und Lexikongröße.
// Die festen Werte beschreiben das Verfahren. Die Bewertungslogik soll dieselben Konstanten verwenden
// (z. B. VERFAHREN_VERSION), damit Anzeige und Berechnung nicht auseinanderlaufen.
import { anfrageOhneBenutzer } from '../lib/datenbank.js';
import { datenbankKonfiguriert } from '../lib/einstellungen.js';

// Erhöht sich, wenn Schwellen oder Dämpfung angepasst werden (Kap. 6.4, Kalibrierung).
export const VERFAHREN_VERSION = '1.0';

// "name" muss genau so in import_lauf.quelle stehen, damit der letzte Import gefunden wird.
export const QUELLEN = Object.freeze([
  { name: 'Finnhub', typ: 'nachrichten', rolle: 'primär' },
  { name: 'RSS', typ: 'nachrichten', rolle: 'Ergänzung' },
  { name: 'Alpha Vantage', typ: 'kurse', rolle: 'primär' },
]);

export const METHODIK = Object.freeze({
  verfahren: {
    name: 'lexikon',
    version: VERFAHREN_VERSION,
    schritte: [
      'Überschrift (doppelt) und Zusammenfassung verbinden',
      'In Wörter zerlegen, Stoppwörter entfernen',
      'Mit Lexikon vergleichen: +1 positiv, −1 negativ',
      'Verneinung in den 3 Wörtern davor dreht das Vorzeichen',
      's = (P − N) / (P + N + 2)',
      'positiv > 0,05 · negativ < −0,05 · sonst neutral',
    ],
    formel: 's = (P − N) / (P + N + 2)',
    gewichtUeberschrift: 2,
    verneinungFensterWoerter: 3,
  },
  schwellen: { positiv: 0.05, negativ: -0.05 },
  skala: { min: 0, neutral: 50, max: 100 },
  gewichtung: {
    nachrichten: 0.8,
    kurse: 0.2,
    halbwertszeitTage: 7,
    mindestanzahlNachrichten: 5,
    formel: 'Score = 50 + 50 · Σ(wᵢ · sᵢ) / Σwᵢ mit wᵢ = 0,5^(tᵢ / 7)',
  },
  kalibrierung: {
    // Wird vor der Vorabversion ermittelt (Kap. 6.4). Bis dahin null, das Frontend zeigt dann "– %".
    trefferquoteProzent: null,
    anzahlSchlagzeilen: 50,
  },
  lexikon: { quelle: 'Loughran-McDonald Master Dictionary und projekteigene Liste' },
});

/**
 * Liest letzten erfolgreichen Import je Quelle und Lexikongröße.
 * Ist die Datenbank nicht eingerichtet oder nicht erreichbar, bleiben die Werte null,
 * damit die Seite die festen Werte trotzdem anzeigen kann.
 */
async function datenbankWerte(context) {
  if (!datenbankKonfiguriert()) return { importe: new Map(), lexikongroesse: null };
  try {
    const anfrage = await anfrageOhneBenutzer();
    const r = await anfrage.query(`
      SELECT quelle, MAX(ende) AS letzter_import
        FROM dbo.import_lauf
       WHERE status IN (N'erfolgreich', N'teilweise')
       GROUP BY quelle;
      SELECT COUNT(*) AS anzahl FROM dbo.lexikon_eintrag;`);
    const importe = new Map(r.recordsets[0].map((z) => [z.quelle, z.letzter_import]));
    return { importe, lexikongroesse: r.recordsets[1][0].anzahl };
  } catch (err) {
    context.warn('Methodik ohne Datenbankwerte:', err);
    return { importe: new Map(), lexikongroesse: null };
  }
}

export async function methodik(request, context) {
  const { importe, lexikongroesse } = await datenbankWerte(context);
  const quellen = QUELLEN.map((q) => ({
    ...q,
    letzterImport: importe.get(q.name)?.toISOString() ?? null,
  }));
  return {
    status: 200,
    jsonBody: { quellen, ...METHODIK, lexikon: { ...METHODIK.lexikon, groesse: lexikongroesse } },
    headers: { 'Cache-Control': 'private, max-age=300' },
  };
}
