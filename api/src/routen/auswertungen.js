// /api/auswertungen: Auswertungen speichern, öffnen, löschen, vergleichen (LF-18, Pflichtenheft v0.4 Kap. 6.6).
//
// Eine Auswertung ist eine Momentaufnahme: Die API berechnet die Werte beim Speichern und ändert sie danach nie mehr.
import { holeBenutzerId } from '../lib/benutzer.js';
import { mitBenutzer, sperreBenutzer, sql } from '../lib/datenbank.js';
import { leseJson, pruefeId, pruefePfadId, pruefeTicker, pruefeZeitraum, ungueltig } from '../lib/eingabe.js';
import { ApiFehler } from '../lib/fehler.js';
import { berechneSentiment } from '../lib/sentiment.js';
import { holeWertpapier } from '../lib/wertpapier.js';
import { runde } from '../lib/zahlen.js';

const MAX_AUSWERTUNGEN = 50;
const NAME_MAX = 100; // so lang wie die Spalte bezeichnung
// Verglichene Felder mit ihren Nachkommastellen
const VERGLEICH = {
  score: 1, nachrichten_score: 1, kurs_score: 1, meldungen: 0, positiv: 2, neutral: 2, negativ: 2, trend: 1,
};

const AUSWAHL = `
  SELECT a.auswertung_id AS id, a.bezeichnung AS name, w.ticker,
         CONVERT(CHAR(10), a.von, 23) AS von, CONVERT(CHAR(10), a.bis, 23) AS bis,
         a.gesamt_score AS score, a.nachrichten_score, a.kurs_score, a.anzahl AS meldungen,
         a.anteil_pos AS positiv, a.anteil_neu AS neutral, a.anteil_neg AS negativ, a.trend_punkte AS trend,
         a.gewichtung, a.verfahren_version, a.gespeichert_am
    FROM dbo.auswertung AS a
    JOIN dbo.wertpapier AS w ON w.wertpapier_id = a.wertpapier_id
   WHERE a.benutzer_id = @benutzer`;

const alsAuswertung = (z) => ({ ...z, gewichtung: JSON.parse(z.gewichtung) });

/** Liest eine eigene Auswertung. Fremde sind unsichtbar und ergeben deshalb auch 404 (T-07). */
async function holeAuswertung(anfrage, benutzerId, id) {
  const { recordset: [zeile] } = await anfrage()
    .input('benutzer', sql.Int, benutzerId)
    .input('id', sql.Int, id)
    .query(`${AUSWAHL} AND a.auswertung_id = @id`);
  if (!zeile) throw nichtGefunden();
  return alsAuswertung(zeile);
}

function nichtGefunden() {
  return new ApiFehler(404, 'NICHT_GEFUNDEN', 'Diese Auswertung gibt es nicht.');
}

export async function auswertungenListe(request) {
  const benutzerId = await holeBenutzerId(request);
  const { recordset } = await mitBenutzer(benutzerId, (anfrage) => anfrage()
    .input('benutzer', sql.Int, benutzerId)
    .query(`${AUSWAHL} ORDER BY a.gespeichert_am DESC, a.auswertung_id DESC`));
  return { status: 200, jsonBody: recordset.map(alsAuswertung), headers: { 'Cache-Control': 'no-store' } };
}

export async function auswertungSpeichern(request) {
  const benutzerId = await holeBenutzerId(request);
  const eingabe = await leseJson(request);
  const name = typeof eingabe.name === 'string' ? eingabe.name.trim() : '';
  if (!name || name.length > NAME_MAX) throw ungueltig(`Der Name muss 1 bis ${NAME_MAX} Zeichen haben.`);
  const ticker = pruefeTicker(eingabe.wertpapier);
  const { von, bis } = pruefeZeitraum(eingabe.von, eingabe.bis);

  const auswertung = await mitBenutzer(benutzerId, async (anfrage) => {
    const wertpapier = await holeWertpapier(anfrage, ticker);
    await sperreBenutzer(anfrage, benutzerId); // sonst könnten gleichzeitige Anfragen das Limit überschreiten
    const { recordset: [{ anzahl }] } = await anfrage()
      .input('benutzer', sql.Int, benutzerId)
      .query('SELECT COUNT(*) AS anzahl FROM dbo.auswertung WHERE benutzer_id = @benutzer');
    if (anzahl >= MAX_AUSWERTUNGEN) {
      throw new ApiFehler(409, 'LIMIT_ERREICHT',
        `Du hast schon ${MAX_AUSWERTUNGEN} Auswertungen gespeichert. Bitte lösche zuerst eine.`);
    }

    const s = await berechneSentiment(anfrage, wertpapier, von, bis);
    const { recordset: [{ id }] } = await anfrage()
      .input('benutzer', sql.Int, benutzerId)
      .input('wertpapier', sql.Int, wertpapier.wertpapier_id)
      .input('name', sql.NVarChar(NAME_MAX), name)
      .input('von', sql.Date, von)
      .input('bis', sql.Date, bis)
      .input('gesamt', sql.Decimal(5, 2), s.score.gesamt)
      .input('nachrichten', sql.Decimal(5, 2), s.score.nachrichten)
      .input('kurse', sql.Decimal(5, 2), s.score.kurse)
      .input('anzahl', sql.Int, s.anzahl)
      .input('positiv', sql.Decimal(5, 4), s.verteilung.positiv)
      .input('neutral', sql.Decimal(5, 4), s.verteilung.neutral)
      .input('negativ', sql.Decimal(5, 4), s.verteilung.negativ)
      .input('trend', sql.Decimal(5, 2), s.trend)
      .input('gewichtung', sql.NVarChar(200), JSON.stringify(s.gewichtung))
      .input('version', sql.NVarChar(20), s.verfahren_version)
      .query(`
        INSERT INTO dbo.auswertung (benutzer_id, wertpapier_id, bezeichnung, von, bis, gesamt_score, nachrichten_score,
                                    kurs_score, anzahl, anteil_pos, anteil_neu, anteil_neg, trend_punkte, gewichtung,
                                    verfahren_version)
        OUTPUT inserted.auswertung_id AS id
        VALUES (@benutzer, @wertpapier, @name, @von, @bis, @gesamt, @nachrichten,
                @kurse, @anzahl, @positiv, @neutral, @negativ, @trend, @gewichtung, @version)`);
    return holeAuswertung(anfrage, benutzerId, id);
  });
  return { status: 201, jsonBody: auswertung, headers: { 'Cache-Control': 'no-store' } };
}

export async function auswertungLesen(request) {
  const benutzerId = await holeBenutzerId(request);
  const id = pruefePfadId(request.params.id, 'id');
  const auswertung = await mitBenutzer(benutzerId, (anfrage) => holeAuswertung(anfrage, benutzerId, id));
  return { status: 200, jsonBody: auswertung, headers: { 'Cache-Control': 'no-store' } };
}

export async function auswertungLoeschen(request) {
  const benutzerId = await holeBenutzerId(request);
  const id = pruefePfadId(request.params.id, 'id');
  await mitBenutzer(benutzerId, async (anfrage) => {
    const { rowsAffected } = await anfrage()
      .input('benutzer', sql.Int, benutzerId)
      .input('id', sql.Int, id)
      .query('DELETE FROM dbo.auswertung WHERE benutzer_id = @benutzer AND auswertung_id = @id');
    if (rowsAffected[0] === 0) throw nichtGefunden();
  });
  return { status: 204, headers: { 'Cache-Control': 'no-store' } };
}

export async function auswertungenVergleich(request) {
  const benutzerId = await holeBenutzerId(request);
  const teile = (request.query.get('ids') ?? '').split(',');
  const [idA, idB] = teile.map((teil) => (/^\d+$/.test(teil) ? Number(teil) : NaN));
  if (teile.length !== 2 || idA === idB) throw ungueltig('Bitte wähle genau zwei verschiedene Auswertungen aus.');
  pruefeId(idA, 'ids');
  pruefeId(idB, 'ids');

  const [a, b] = await mitBenutzer(benutzerId, async (anfrage) => [
    await holeAuswertung(anfrage, benutzerId, idA),
    await holeAuswertung(anfrage, benutzerId, idB),
  ]);
  const differenzen = Object.fromEntries(Object.entries(VERGLEICH).map(([feld, stellen]) =>
    [feld, a[feld] === null || b[feld] === null ? null : runde(b[feld] - a[feld], stellen)]));
  return { status: 200, jsonBody: { a, b, differenzen }, headers: { 'Cache-Control': 'no-store' } };
}
