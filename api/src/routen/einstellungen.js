// /api/einstellungen: Standard-Zeitraum und Standard-Wertpapier (LF-03, Pflichtenheft v0.4 Kap. 6.1).
import { holeBenutzerId } from '../lib/benutzer.js';
import { mitBenutzer, sperreBenutzer, sql } from '../lib/datenbank.js';
import { leseJson, pruefeId, ungueltig } from '../lib/eingabe.js';

const ZEITRAEUME = [7, 30, 90];
const STANDARD_ZEITRAUM = 30;

/** Ohne gespeichertes Standard-Wertpapier gilt das erste der Beobachtungsliste (nach Ticker sortiert). */
async function lesen(anfrage, benutzerId) {
  const { recordsets: [[gespeichert], [wertpapier]] } = await anfrage()
    .input('benutzer', sql.Int, benutzerId)
    .query(`
      SELECT standard_zeitraum_tage, geaendert_am FROM dbo.einstellung WHERE benutzer_id = @benutzer;
      SELECT TOP 1 w.wertpapier_id, w.ticker
        FROM dbo.beobachtung AS b
        JOIN dbo.wertpapier AS w ON w.wertpapier_id = b.wertpapier_id
        LEFT JOIN dbo.einstellung AS e ON e.benutzer_id = b.benutzer_id AND e.standard_wertpapier_id = b.wertpapier_id
       WHERE b.benutzer_id = @benutzer
       ORDER BY CASE WHEN e.benutzer_id IS NULL THEN 1 ELSE 0 END, w.ticker;`);
  return {
    standard_zeitraum_tage: gespeichert?.standard_zeitraum_tage ?? STANDARD_ZEITRAUM,
    standard_wertpapier_id: wertpapier?.wertpapier_id ?? null,
    standard_wertpapier: wertpapier?.ticker ?? null,
    geaendert_am: gespeichert?.geaendert_am ?? null,
  };
}

export async function einstellungenLesen(request) {
  const benutzerId = await holeBenutzerId(request);
  const einstellungen = await mitBenutzer(benutzerId, (anfrage) => lesen(anfrage, benutzerId));
  return { status: 200, jsonBody: einstellungen, headers: { 'Cache-Control': 'no-store' } };
}

export async function einstellungenSpeichern(request) {
  const benutzerId = await holeBenutzerId(request);
  const { standard_zeitraum_tage: tage, standard_wertpapier_id: wertpapierId } = await leseJson(request);
  if (!ZEITRAEUME.includes(tage)) throw ungueltig('Der Standard-Zeitraum muss 7, 30 oder 90 Tage sein.');
  if (wertpapierId !== null) pruefeId(wertpapierId, 'standard_wertpapier_id'); // null ist erlaubt, fehlen nicht

  const einstellungen = await mitBenutzer(benutzerId, async (anfrage) => {
    const abfrage = (text) => anfrage()
      .input('benutzer', sql.Int, benutzerId)
      .input('tage', sql.TinyInt, tage)
      .input('wertpapier', sql.Int, wertpapierId)
      .query(text);
    await sperreBenutzer(anfrage, benutzerId); // die Beobachtungsliste darf sich bis zum Speichern nicht ändern

    if (wertpapierId !== null) {
      const { recordset } = await abfrage(
        'SELECT 1 AS ok FROM dbo.beobachtung WHERE benutzer_id = @benutzer AND wertpapier_id = @wertpapier');
      if (recordset.length === 0) {
        throw ungueltig('Das Standard-Wertpapier muss auf deiner Beobachtungsliste stehen.');
      }
    }
    await abfrage(`
      MERGE dbo.einstellung AS ziel
      USING (SELECT @benutzer AS benutzer_id) AS quelle ON ziel.benutzer_id = quelle.benutzer_id
      WHEN MATCHED THEN
        UPDATE SET standard_zeitraum_tage = @tage, standard_wertpapier_id = @wertpapier, geaendert_am = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (benutzer_id, standard_zeitraum_tage, standard_wertpapier_id) VALUES (@benutzer, @tage, @wertpapier);`);
    return lesen(anfrage, benutzerId);
  });
  return { status: 200, jsonBody: einstellungen, headers: { 'Cache-Control': 'no-store' } };
}
