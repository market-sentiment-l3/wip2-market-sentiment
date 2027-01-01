import { schluessel } from './schluessel.js';
import { AlphaVantageClient } from './alpha_vantage.js';
import {
  beobachteteWertpapiere,
  beginneImport,
  beendeImport,
  speichereKurs,
} from './import_speicher.js';

/**
 * Importiert tägliche Schlusskurse für aktive, mindestens einmal beobachtete Wertpapiere.
 * Der Ablauf ist für den späteren Scheduler-Aufruf aus MS-39 vorgesehen.
 */
export async function importiereKurse(context, deps = {}) {
  const wertpapiere = await (deps.beobachteteWertpapiere || beobachteteWertpapiere)();
  const client = deps.client || new AlphaVantageClient({
    apiKey: schluessel('ALPHAVANTAGE_API_KEY'),
  });
  const lauf = await (deps.beginneImport || beginneImport)('kurse', 'Alpha Vantage');

  let gelesen = 0;
  let gespeichert = 0;
  let fehlerhaft = 0;

  for (const wp of wertpapiere) {
    try {
      const kurse = await client.kurse(wp.ticker);
      gelesen += kurse.length;

      for (const kurs of kurse) {
        try {
          await (deps.speichereKurs || speichereKurs)(wp.wertpapier_id, kurs);
          gespeichert++;
        } catch (err) {
          fehlerhaft++;
          context.error(
            `Alpha Vantage: Kurs für ${wp.ticker} am ${kurs.handelstag.toISOString().slice(0, 10)} konnte nicht gespeichert werden:`,
            err,
          );
        }
      }
    } catch (err) {
      fehlerhaft++;
      context.error(`Alpha Vantage: Import für ${wp.ticker} fehlgeschlagen:`, err);

      // Das globale Kontingent ist erschöpft; weitere Ticker-Anfragen würden scheitern.
      if (err.code === 'ALPHA_VANTAGE_DAILY_LIMIT' ||
          err.code === 'ALPHA_VANTAGE_PROVIDER_LIMIT') {
        break;
      }
    }
  }

  await (deps.beendeImport || beendeImport)(lauf, {
    gelesen,
    gespeichert,
    fehlerhaft,
  });

  return { lauf, gelesen, gespeichert, fehlerhaft };
}
