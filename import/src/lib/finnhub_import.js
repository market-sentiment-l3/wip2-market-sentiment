import { schluessel } from './schluessel.js';
import { FinnhubClient } from './finnhub.js';
import {
  beobachteteWertpapiere,
  beginneImport,
  beendeImport,
  speichereNachricht,
} from './import_speicher.js';

/**
 * Importiert Finnhub-Nachrichten für alle aktiven, mindestens einmal beobachteten Wertpapiere.
 * Die Funktion wird später vom Scheduler-Ticket MS-39 aufgerufen.
 */
export async function importiereNachrichten(context, deps = {}) {
  const wertpapiere = await (deps.beobachteteWertpapiere || beobachteteWertpapiere)();
  const client = deps.client || new FinnhubClient({
    apiKey: schluessel('FINNHUB_API_KEY'),
  });
  const lauf = await (deps.beginneImport || beginneImport)('nachrichten', 'Finnhub');

  let gelesen = 0;
  let gespeichert = 0;
  let duplikate = 0;
  let fehlerhaft = 0;

  for (const wp of wertpapiere) {
    try {
      const news = await client.nachrichten(wp.ticker);
      gelesen += news.length;

      for (const nachricht of news) {
        try {
          const neu = await (deps.speichereNachricht || speichereNachricht)(
            lauf,
            wp.wertpapier_id,
            nachricht,
          );
          if (neu) gespeichert++;
          else duplikate++;
        } catch (err) {
          fehlerhaft++;
          context.error(
            `Finnhub: Nachricht für ${wp.ticker} konnte nicht gespeichert werden:`,
            err,
          );
        }
      }
    } catch (err) {
      fehlerhaft++;
      context.error(`Finnhub: Import für ${wp.ticker} fehlgeschlagen:`, err);
    }
  }

  await (deps.beendeImport || beendeImport)(lauf, {
    gelesen,
    gespeichert,
    duplikate,
    fehlerhaft,
  });

  return { lauf, gelesen, gespeichert, duplikate, fehlerhaft };
}
