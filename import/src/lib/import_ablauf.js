import { schluessel } from './schluessel.js';
import { FinnhubClient } from './finnhub.js';
import { AlphaVantageClient } from './alpha_vantage.js';
import {
  beobachteteWertpapiere,
  beginneImport,
  beendeImport,
  speichereNachricht,
  speichereKurs,
} from './import_speicher.js';

export async function importiereNachrichten(context, deps = {}) {
  const wertpapiere = await (deps.beobachteteWertpapiere || beobachteteWertpapiere)();
  const client = deps.client || new FinnhubClient({ apiKey: schluessel('FINNHUB_API_KEY') });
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
            undefined, lauf, wp.wertpapier_id, nachricht,
          );
          if (neu) gespeichert++;
          else duplikate++;
        } catch (err) {
          fehlerhaft++;
          context.error(`Finnhub: Nachricht für ${wp.ticker} konnte nicht gespeichert werden:`, err);
        }
      }
    } catch (err) {
      fehlerhaft++;
      context.error(`Finnhub: Import für ${wp.ticker} fehlgeschlagen:`, err);
    }
  }

  await (deps.beendeImport || beendeImport)(lauf, { gelesen, gespeichert, duplikate, fehlerhaft });
  return { lauf, gelesen, gespeichert, duplikate, fehlerhaft };
}

export async function importiereKurse(context, deps = {}) {
  const wertpapiere = await (deps.beobachteteWertpapiere || beobachteteWertpapiere)();
  const client = deps.client || new AlphaVantageClient({ apiKey: schluessel('ALPHAVANTAGE_API_KEY') });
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
          await (deps.speichereKurs || speichereKurs)(
            undefined, wp.wertpapier_id, lauf, kurs,
          );
          gespeichert++;
        } catch (err) {
          fehlerhaft++;
          context.error(`Alpha Vantage: Kurs für ${wp.ticker} konnte nicht gespeichert werden:`, err);
        }
      }
    } catch (err) {
      fehlerhaft++;
      context.error(`Alpha Vantage: Import für ${wp.ticker} fehlgeschlagen:`, err);
      // Quotenfehler gelten für alle folgenden Ticker; weitere Requests wären unnötig.
      if (err.code === 'ALPHA_VANTAGE_DAILY_LIMIT' ||
          err.code === 'ALPHA_VANTAGE_PROVIDER_LIMIT') break;
    }
  }

  await (deps.beendeImport || beendeImport)(lauf, { gelesen, gespeichert, fehlerhaft });
  return { lauf, gelesen, gespeichert, fehlerhaft };
}
