import { holeJson, zeitpunkt } from './provider.js';
import { reserviereApiAbruf } from './import_speicher.js';

const TAGESLIMIT = 25;

export class AlphaVantageClient {
  #apiKey;
  #fetch;
  #reserviere;

  constructor({ apiKey, fetchFn = fetch, reserveCall = reserviereApiAbruf }) {
    if (!apiKey) throw new Error('ALPHAVANTAGE_API_KEY fehlt.');
    this.#apiKey = apiKey;
    this.#fetch = fetchFn;
    this.#reserviere = reserveCall;
  }

  async kurse(ticker) {
    // Gemeinsame SQL-Reservierung schützt auch vor parallelen Läufen und Neustarts.
    await this.#reserviere('Alpha Vantage', {
      minutenLimit: 5,
      tagesLimit: TAGESLIMIT,
    });

    const url = new URL('https://www.alphavantage.co/query');
    url.search = new URLSearchParams({
      function: 'TIME_SERIES_DAILY',
      symbol: ticker,
      outputsize: 'compact',
      apikey: this.#apiKey,
    }).toString();

    const daten = await holeJson(url, { fetchFn: this.#fetch });
    const hinweis = daten.Note || daten.Information;

    if (hinweis) {
      const err = new Error(
        `Alpha Vantage: ${String(hinweis).slice(0, 300)}`,
      );
      err.code = 'ALPHA_VANTAGE_PROVIDER_LIMIT';
      throw err;
    }

    if (daten['Error Message']) {
      throw new Error(
        `Alpha Vantage: ${String(daten['Error Message']).slice(0, 300)}`,
      );
    }

    const serie = daten['Time Series (Daily)'];
    if (!serie || typeof serie !== 'object') {
      throw new Error(`Alpha-Vantage-Kursdaten für ${ticker} fehlen.`);
    }

    return Object.entries(serie).map(([tag, werte]) => {
      const schlusskurs = Number(werte['4. close']);
      if (!Number.isFinite(schlusskurs) || schlusskurs <= 0) {
        throw new Error(`Ungültiger Schlusskurs für ${ticker} am ${tag}.`);
      }

      return {
        ticker,
        handelstag: zeitpunkt(tag),
        schlusskurs,
        quelle: 'Alpha Vantage',
      };
    }).sort((a, b) => a.handelstag - b.handelstag);
  }
}
