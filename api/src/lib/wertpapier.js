// Sucht das ausgewählte Wertpapier zum Ticker.
import { sql } from './datenbank.js';
import { ApiFehler } from './fehler.js';

/**
 * Liefert { wertpapier_id, ticker } oder wirft 404. Inaktive Wertpapiere werden gefunden, weil sie auf bestehenden
 * Beobachtungslisten bleiben (MS-34).
 */
export async function holeWertpapier(anfrage, ticker) {
  // Länger als die Spalte ticker, damit zu lange Eingaben nicht abgeschnitten werden und dann doch passen
  const { recordset: [wertpapier] } = await anfrage()
    .input('ticker', sql.NVarChar(sql.MAX), ticker)
    .query('SELECT wertpapier_id, ticker FROM dbo.wertpapier WHERE ticker = @ticker');
  if (!wertpapier) throw new ApiFehler(404, 'NICHT_GEFUNDEN', 'Dieses Wertpapier gibt es nicht.');
  return wertpapier;
}
