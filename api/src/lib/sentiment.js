// Berechnet Score, Verteilung, Trend und Verlauf für ein Wertpapier und einen Zeitraum
// (LF-13 bis LF-16, Pflichtenheft v0.4 Kap. 6.5).
//
// Der Zeitraumwert entsteht aus den einzelnen Bewertungen und Kursen. Die Tageswerte für Verlauf und Trend
// liest die API nur aus score_tag, dort schreibt sie die Function bewerten_aggregieren (MS-42).
import { sql } from './datenbank.js';
import { runde } from './zahlen.js';
import { METHODIK, QUELLEN, VERFAHREN_VERSION } from '../routen/methodik.js';

export const VERFAHREN = METHODIK.verfahren.name;
const { nachrichten: GEWICHT_NACHRICHTEN, kurse: GEWICHT_KURSE, halbwertszeit_tage: HALBWERTSZEIT } = METHODIK.gewichtung;
export const GEWICHTUNG = Object.freeze({
  nachrichten: GEWICHT_NACHRICHTEN, kurse: GEWICHT_KURSE, halbwertszeit_tage: HALBWERTSZEIT,
});

const VOLLER_AUSSCHLAG_PROZENT = 10; // ±10 % Kursänderung entsprechen den Extremwerten 0 und 100
const VERALTET_NACH_MS = 16 * 60 * 60 * 1000; // LF-10
// Fällt Finnhub aus, gilt der Datenstand als veraltet, auch wenn RSS noch läuft (T-10).
const HAUPTQUELLE = QUELLEN.find((q) => q.typ === 'nachrichten' && q.rolle === 'primär').name;

/** Kurs-Score: 50 + 50 · Δ / 10 %, begrenzt auf 0 bis 100. */
export function kursScore(erster, letzter) {
  const veraenderung = (letzter / erster - 1) * 100;
  return Math.min(100, Math.max(0, 50 + (50 * veraenderung) / VOLLER_AUSSCHLAG_PROZENT));
}

/** Gesamt-Score. Ohne Kurse zählt nur der Nachrichten-Score, ohne Nachrichten gibt es keinen. */
export function gesamtScore(nachrichten, kurse) {
  if (nachrichten === null || kurse === null) return nachrichten;
  return GEWICHT_NACHRICHTEN * nachrichten + GEWICHT_KURSE * kurse;
}

/** Datenstand der Nachrichten im Zeitraum (LF-10). */
export function datenstand(anzahl, letzterImport, jetzt = Date.now()) {
  if (anzahl === 0) return 'keine_daten';
  return letzterImport && jetzt - letzterImport <= VERALTET_NACH_MS ? 'aktuell' : 'veraltet';
}

/** Liefert die Antwort von GET /api/sentiment. POST /api/auswertungen speichert dieselben Werte. */
export async function berechneSentiment(anfrage, { wertpapier_id: id, ticker }, von, bis) {
  const { recordsets: [[n], [k], verlauf, [stand]] } = await anfrage()
    .input('wertpapier', sql.Int, id)
    .input('von', sql.Date, von)
    .input('bis', sql.Date, bis)
    .input('verfahren', sql.NVarChar(30), VERFAHREN)
    .input('halbwertszeit', sql.Float, HALBWERTSZEIT)
    .input('hauptquelle', sql.NVarChar(50), HAUPTQUELLE)
    .query(`
      -- Gewicht = 0,5^(t / 7), t = ganze Kalendertage (UTC) zwischen Veröffentlichung und bis
      SELECT COUNT(*) AS anzahl,
             COUNT(CASE WHEN b.klasse = N'positiv' THEN 1 END) AS positiv,
             COUNT(CASE WHEN b.klasse = N'neutral' THEN 1 END) AS neutral,
             COUNT(CASE WHEN b.klasse = N'negativ' THEN 1 END) AS negativ,
             SUM(g.gewicht * b.score) / SUM(g.gewicht) AS mittel,
             MAX(n.veroeffentlicht_am) AS letzte_nachricht,
             MAX(CAST(n.ist_testdaten AS INT)) AS testdaten
        FROM dbo.nachricht AS n
        JOIN dbo.bewertung AS b ON b.nachricht_id = n.nachricht_id AND b.verfahren = @verfahren
       CROSS APPLY (SELECT POWER(CAST(0.5 AS FLOAT), DATEDIFF(DAY, n.veroeffentlicht_am, @bis) / @halbwertszeit) AS gewicht) AS g
       WHERE n.wertpapier_id = @wertpapier
         AND n.veroeffentlicht_am >= @von AND n.veroeffentlicht_am < DATEADD(DAY, 1, @bis);

      SELECT (SELECT TOP 1 schlusskurs FROM dbo.kurs
               WHERE wertpapier_id = @wertpapier AND handelstag BETWEEN @von AND @bis ORDER BY handelstag) AS erster,
             (SELECT TOP 1 schlusskurs FROM dbo.kurs
               WHERE wertpapier_id = @wertpapier AND handelstag BETWEEN @von AND @bis ORDER BY handelstag DESC) AS letzter,
             (SELECT MAX(CAST(ist_testdaten AS INT)) FROM dbo.kurs
               WHERE wertpapier_id = @wertpapier AND handelstag BETWEEN @von AND @bis) AS testdaten;

      SELECT CONVERT(CHAR(10), tag, 23) AS tag, gesamt_score, nachrichten_score, kurs_score
        FROM dbo.score_tag
       WHERE wertpapier_id = @wertpapier AND tag BETWEEN @von AND @bis
         AND (gesamt_score IS NOT NULL OR nachrichten_score IS NOT NULL OR kurs_score IS NOT NULL)
       ORDER BY score_tag.tag;

      SELECT (SELECT MAX(ende) FROM dbo.import_lauf
               WHERE typ = N'nachrichten' AND quelle = @hauptquelle
                 AND status IN (N'erfolgreich', N'teilweise')) AS letzter_import,
             (SELECT TOP 1 b.verfahren_version
                FROM dbo.nachricht AS n
                JOIN dbo.bewertung AS b ON b.nachricht_id = n.nachricht_id AND b.verfahren = @verfahren
               WHERE n.wertpapier_id = @wertpapier
                 AND n.veroeffentlicht_am >= @von AND n.veroeffentlicht_am < DATEADD(DAY, 1, @bis)
               ORDER BY b.bewertet_am DESC) AS version;`);

  const nachrichten = n.mittel === null ? null : 50 + 50 * n.mittel;
  const kurse = k.erster === null ? null : kursScore(k.erster, k.letzter);
  const anteil = (zahl) => (n.anzahl === 0 ? null : runde(zahl / n.anzahl, 2));
  const gesamtwerte = verlauf.map((z) => z.gesamt_score).filter((wert) => wert !== null);

  return {
    wertpapier: ticker,
    von,
    bis,
    score: {
      gesamt: runde(gesamtScore(nachrichten, kurse), 1),
      nachrichten: runde(nachrichten, 1),
      kurse: runde(kurse, 1),
    },
    skala: METHODIK.skala,
    gewichtung: GEWICHTUNG,
    anzahl: n.anzahl,
    anzahl_je_klasse: { positiv: n.positiv, neutral: n.neutral, negativ: n.negativ },
    verteilung: { positiv: anteil(n.positiv), neutral: anteil(n.neutral), negativ: anteil(n.negativ) },
    // Ein einzelner Tageswert ergibt noch keinen Trend
    trend: gesamtwerte.length < 2 ? null : runde(gesamtwerte.at(-1) - gesamtwerte[0], 1),
    wenig_daten: n.anzahl < METHODIK.gewichtung.mindestanzahl_nachrichten,
    enthaelt_testdaten: n.testdaten === 1 || k.testdaten === 1,
    aktualitaet: {
      letzter_import: stand.letzter_import,
      letzte_nachricht: n.letzte_nachricht,
      status: datenstand(n.anzahl, stand.letzter_import),
    },
    verlauf: verlauf.map((z) => ({
      tag: z.tag,
      gesamt: runde(z.gesamt_score, 1),
      nachrichten: runde(z.nachrichten_score, 1),
      kurse: runde(z.kurs_score, 1),
    })),
    verfahren: VERFAHREN,
    verfahren_version: stand.version ?? VERFAHREN_VERSION,
  };
}
