// /api/nachrichten: Bewertete Nachrichten auflisten und im Detail erklären (LF-12, LF-16, Pflichtenheft v0.4 Kap. 6.4).
import { holeBenutzerId } from '../lib/benutzer.js';
import { ohneBenutzer, sql } from '../lib/datenbank.js';
import { leseAuswahl, pruefePfadId, ungueltig } from '../lib/eingabe.js';
import { ApiFehler } from '../lib/fehler.js';
import { VERFAHREN } from '../lib/sentiment.js';
import { holeWertpapier } from '../lib/wertpapier.js';
import { runde } from '../lib/zahlen.js';

const KLASSEN = ['positiv', 'neutral', 'negativ'];
const SEITENGROESSE = 25;
// Die Spalte quelle darf nicht leer sein. Fehlt die Quelle, schreibt der Import diesen Text (db/README.md).
const QUELLE_FEHLT = 'unbekannt';

const SPALTEN = `n.nachricht_id, w.ticker, n.ueberschrift, n.zusammenfassung, n.quelle, n.quelle_typ, n.url,
  n.veroeffentlicht_am, n.qualitaet, n.ist_testdaten, b.score, b.klasse`;
// Nur bewertete Nachrichten: Deutsche Texte bewertet das Verfahren nicht, sie erscheinen deshalb nicht.
const TABELLEN = `dbo.nachricht AS n
  JOIN dbo.wertpapier AS w ON w.wertpapier_id = n.wertpapier_id
  JOIN dbo.bewertung AS b ON b.nachricht_id = n.nachricht_id AND b.verfahren = @verfahren`;

function alsEintrag(z) {
  const quelle = z.quelle === QUELLE_FEHLT ? null : z.quelle;
  const felder = { zusammenfassung: z.zusammenfassung, url: z.url, quelle };
  return {
    id: Number(z.nachricht_id), // BIGINT kommt als Text aus der Datenbank
    ticker: z.ticker,
    titel: z.ueberschrift,
    quelle,
    quelle_typ: z.quelle_typ,
    url: z.url,
    zeit: z.veroeffentlicht_am,
    wert: z.score,
    klasse: z.klasse,
    qualitaet: z.qualitaet,
    fehlende_felder: Object.keys(felder).filter((name) => !felder[name]),
    ist_testdaten: z.ist_testdaten,
  };
}

/** Rechenweg nach s = (P − N) / (P + N + 2). Ein verneinter Treffer zählt mit umgekehrtem Vorzeichen (LF-11). */
export function rechenweg(treffer) {
  const summe = (vorzeichen) => treffer
    .filter((t) => (t.verneint ? -t.polaritaet : t.polaritaet) === vorzeichen)
    .reduce((s, t) => s + t.gewicht, 0);
  const p = summe(1);
  const n = summe(-1);
  return { positiv: p, negativ: n, formel: `(${p} - ${n}) / (${p} + ${n} + 2) = ${runde((p - n) / (p + n + 2), 3)}` };
}

export async function nachrichtenListe(request) {
  await holeBenutzerId(request); // prüft Anmeldung und Sperre
  const { ticker, von, bis } = leseAuswahl(request);
  const klasse = request.query.get('klasse') || null; // leer bedeutet: alle Klassen
  if (klasse && !KLASSEN.includes(klasse)) throw ungueltig(`Unbekannte Klasse. Erlaubt sind ${KLASSEN.join(', ')}.`);
  const seite = pruefePfadId(request.query.get('seite') || '1', 'seite');

  const antwort = await ohneBenutzer(async (anfrage) => {
    const wertpapier = await holeWertpapier(anfrage, ticker);
    const bedingung = `n.wertpapier_id = @wertpapier
      AND n.veroeffentlicht_am >= @von AND n.veroeffentlicht_am < DATEADD(DAY, 1, @bis)
      AND (@klasse IS NULL OR b.klasse = @klasse)`;
    const { recordsets: [[alle], zeilen] } = await anfrage()
      .input('wertpapier', sql.Int, wertpapier.wertpapier_id)
      .input('von', sql.Date, von)
      .input('bis', sql.Date, bis)
      .input('klasse', sql.NVarChar(10), klasse)
      .input('verfahren', sql.NVarChar(30), VERFAHREN)
      .input('ab', sql.BigInt, (seite - 1) * SEITENGROESSE)
      .input('groesse', sql.Int, SEITENGROESSE)
      .query(`
        SELECT COUNT(*) AS gesamt, MAX(CAST(n.ist_testdaten AS INT)) AS testdaten FROM ${TABELLEN} WHERE ${bedingung};
        SELECT ${SPALTEN} FROM ${TABELLEN} WHERE ${bedingung}
         ORDER BY n.veroeffentlicht_am DESC, n.nachricht_id DESC -- eindeutig, sonst wiederholen sich Einträge beim Blättern
        OFFSET @ab ROWS FETCH NEXT @groesse ROWS ONLY;`);
    return {
      wertpapier: wertpapier.ticker,
      von,
      bis,
      klasse,
      seite,
      seiten: Math.ceil(alle.gesamt / SEITENGROESSE),
      seitengroesse: SEITENGROESSE,
      gesamt: alle.gesamt,
      enthaelt_testdaten: alle.testdaten === 1,
      nachrichten: zeilen.map(alsEintrag),
    };
  });
  return { status: 200, jsonBody: antwort, headers: { 'Cache-Control': 'no-store' } };
}

export async function nachrichtDetail(request) {
  await holeBenutzerId(request);
  const id = pruefePfadId(request.params.id, 'id', Number.MAX_SAFE_INTEGER);
  const { recordset: [z] } = await ohneBenutzer((anfrage) => anfrage()
    .input('id', sql.BigInt, id)
    .input('verfahren', sql.NVarChar(30), VERFAHREN)
    .query(`SELECT ${SPALTEN}, b.treffer, b.verfahren, b.verfahren_version, b.bewertet_am
              FROM ${TABELLEN} WHERE n.nachricht_id = @id`));
  if (!z) throw new ApiFehler(404, 'NICHT_GEFUNDEN', 'Diese Nachricht gibt es nicht.');

  const treffer = JSON.parse(z.treffer ?? '[]')
    .map(({ begriff, polaritaet, verneint, feld, gewicht }) => ({ begriff, polaritaet, verneint, feld, gewicht }));
  return {
    status: 200,
    jsonBody: {
      ...alsEintrag(z),
      zusammenfassung: z.zusammenfassung,
      treffer,
      rechnung: rechenweg(treffer),
      verfahren: z.verfahren,
      verfahren_version: z.verfahren_version,
      bewertet_am: z.bewertet_am,
    },
    headers: { 'Cache-Control': 'no-store' },
  };
}
