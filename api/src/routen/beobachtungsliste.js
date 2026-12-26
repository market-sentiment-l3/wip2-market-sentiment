// /api/beobachtungsliste: Eigene Beobachtungsliste lesen, ergänzen, kürzen (LF-02, Pflichtenheft v0.4 Kap. 6.1).
import { holeBenutzerId } from '../lib/benutzer.js';
import { mitBenutzer, sperreBenutzer, sql } from '../lib/datenbank.js';
import { leseJson, pruefeId, pruefePfadId } from '../lib/eingabe.js';
import { ApiFehler } from '../lib/fehler.js';

const MAX_EINTRAEGE = 20;

const AUSWAHL = `
  SELECT w.wertpapier_id, w.ticker, w.name, w.typ, w.markt, w.waehrung, b.hinzugefuegt_am
    FROM dbo.beobachtung AS b
    JOIN dbo.wertpapier AS w ON w.wertpapier_id = b.wertpapier_id
   WHERE b.benutzer_id = @benutzer`;

export async function listeLesen(request) {
  const benutzerId = await holeBenutzerId(request);
  const ergebnis = await mitBenutzer(benutzerId, (anfrage) => anfrage()
    .input('benutzer', sql.Int, benutzerId)
    .query(`${AUSWAHL} ORDER BY w.ticker`));
  return { status: 200, jsonBody: ergebnis.recordset, headers: { 'Cache-Control': 'no-store' } };
}

export async function listeHinzufuegen(request) {
  const benutzerId = await holeBenutzerId(request);
  const wertpapierId = pruefeId((await leseJson(request)).wertpapier_id, 'wertpapier_id');

  const eintrag = await mitBenutzer(benutzerId, async (anfrage) => {
    const abfrage = (text) => anfrage()
      .input('benutzer', sql.Int, benutzerId)
      .input('wertpapier', sql.Int, wertpapierId)
      .query(text);
    await sperreBenutzer(anfrage, benutzerId); // sonst könnten gleichzeitige Anfragen das Limit überschreiten

    const { recordset: [stand] } = await abfrage(`
      SELECT (SELECT ticker FROM dbo.wertpapier WHERE wertpapier_id = @wertpapier AND ist_aktiv = 1) AS ticker,
             (SELECT COUNT(*) FROM dbo.beobachtung WHERE benutzer_id = @benutzer) AS anzahl,
             (SELECT COUNT(*) FROM dbo.beobachtung
               WHERE benutzer_id = @benutzer AND wertpapier_id = @wertpapier) AS vorhanden`);
    if (!stand.ticker) throw new ApiFehler(404, 'NICHT_GEFUNDEN', 'Dieses Wertpapier gibt es nicht.');
    if (stand.vorhanden) {
      throw new ApiFehler(409, 'BEREITS_VORHANDEN', `${stand.ticker} steht schon auf deiner Beobachtungsliste.`);
    }
    if (stand.anzahl >= MAX_EINTRAEGE) {
      throw new ApiFehler(409, 'LIMIT_ERREICHT', `Deine Beobachtungsliste ist voll (höchstens ${MAX_EINTRAEGE} Wertpapiere).`);
    }

    await abfrage('INSERT INTO dbo.beobachtung (benutzer_id, wertpapier_id) VALUES (@benutzer, @wertpapier)');
    return (await abfrage(`${AUSWAHL} AND b.wertpapier_id = @wertpapier`)).recordset[0];
  });
  return { status: 201, jsonBody: eintrag, headers: { 'Cache-Control': 'no-store' } };
}

export async function listeEntfernen(request) {
  const benutzerId = await holeBenutzerId(request);
  const wertpapierId = pruefePfadId(request.params.wertpapier_id, 'wertpapier_id');

  await mitBenutzer(benutzerId, async (anfrage) => {
    await sperreBenutzer(anfrage, benutzerId);
    const ergebnis = await anfrage()
      .input('benutzer', sql.Int, benutzerId)
      .input('wertpapier', sql.Int, wertpapierId)
      .query(`
        DELETE FROM dbo.beobachtung WHERE benutzer_id = @benutzer AND wertpapier_id = @wertpapier;
        -- War es das Standard-Wertpapier, gilt wieder das erste der Liste (NULL).
        UPDATE dbo.einstellung SET standard_wertpapier_id = NULL, geaendert_am = SYSUTCDATETIME()
         WHERE benutzer_id = @benutzer AND standard_wertpapier_id = @wertpapier;`);
    if (ergebnis.rowsAffected[0] === 0) {
      throw new ApiFehler(404, 'NICHT_GEFUNDEN', 'Dieses Wertpapier steht nicht auf deiner Beobachtungsliste.');
    }
  });
  return { status: 204, headers: { 'Cache-Control': 'no-store' } };
}
