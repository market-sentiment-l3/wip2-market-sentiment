import { schluessel } from './schluessel.js';
import { FinnhubClient } from './finnhub.js';
import { AlphaVantageClient } from './alpha_vantage.js';
import { aktiveWertpapiere, beginneImport, beendeImport, speichereNachricht, speichereKurs } from './import_speicher.js';

export async function importiereNachrichten(context, deps = {}) {
  const wertpapiere = await (deps.aktiveWertpapiere || aktiveWertpapiere)();
  const client = deps.client || new FinnhubClient({ apiKey: schluessel('FINNHUB_API_KEY') });
  const start = deps.beginneImport || beginneImport;
  const ende = deps.beendeImport || beendeImport;
  const lauf = await start('nachrichten', 'Finnhub');
  const pool = deps.pool || undefined;
  let gelesen = 0, gespeichert = 0, duplikate = 0, fehlerhaft = 0;
  for (const wp of wertpapiere) {
    try {
      const news = await client.nachrichten(wp.ticker);
      gelesen += news.length;
      for (const n of news) {
        try {
          const neu = await (deps.speichereNachricht || speichereNachricht)(pool, lauf, wp.wertpapier_id, n);
          if (neu) gespeichert++; else duplikate++;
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
  await ende(lauf, { gelesen, gespeichert, duplikate, fehlerhaft });
  return { lauf, gelesen, gespeichert, duplikate, fehlerhaft };
}

export async function importiereKurse(context, deps = {}) {
  const wertpapiere = await (deps.aktiveWertpapiere || aktiveWertpapiere)();
  const client = deps.client || new AlphaVantageClient({ apiKey: schluessel('ALPHAVANTAGE_API_KEY') });
  const start = deps.beginneImport || beginneImport;
  const ende = deps.beendeImport || beendeImport;
  const lauf = await start('kurse', 'Alpha Vantage');
  const pool = deps.pool || undefined;
  let gelesen = 0, gespeichert = 0, fehlerhaft = 0;
  for (const wp of wertpapiere) {
    try {
      const kurse = await client.kurse(wp.ticker);
      gelesen += kurse.length;
      for (const kurs of kurse) {
        try {
          await (deps.speichereKurs || speichereKurs)(pool, wp.wertpapier_id, lauf, kurs);
          gespeichert++;
        } catch (err) {
          fehlerhaft++;
          context.error(`Alpha Vantage: Kurs für ${wp.ticker} konnte nicht gespeichert werden:`, err);
        }
      }
    } catch (err) {
      fehlerhaft++;
      context.error(`Alpha Vantage: Import für ${wp.ticker} fehlgeschlagen:`, err);
    }
  }
  await ende(lauf, { gelesen, gespeichert, fehlerhaft });
  return { lauf, gelesen, gespeichert, fehlerhaft };
}
