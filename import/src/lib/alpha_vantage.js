import { holeJson, zeitpunkt } from './provider.js';

const MIN_ABSTAND_MS = 12_100; // Sicherheitsabstand: maximal fünf Aufrufe in jedem 60-Sekunden-Fenster.
const TAGESLIMIT = 25;

export class AlphaVantageClient {
  #apiKey;
  #fetch;
  #aufrufeHeute = 0;
  #tag = '';
  #letzterAufruf = null;

  constructor({ apiKey, fetchFn = fetch, now = () => Date.now(), sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    if (!apiKey) throw new Error('ALPHAVANTAGE_API_KEY fehlt.');
    this.#apiKey = apiKey;
    this.#fetch = fetchFn;
    this.now = now;
    this.sleep = sleepFn;
  }

  async kurse(ticker) {
    const heute = new Date(this.now()).toISOString().slice(0, 10);
    if (heute !== this.#tag) { this.#tag = heute; this.#aufrufeHeute = 0; }
    if (this.#aufrufeHeute >= TAGESLIMIT) {
      const err = new Error('Alpha-Vantage-Tageslimit (25 API-Aufrufe) erreicht.');
      err.code = 'ALPHA_VANTAGE_DAILY_LIMIT';
      throw err;
    }
    if (this.#letzterAufruf !== null) {
      const warten = MIN_ABSTAND_MS - (this.now() - this.#letzterAufruf);
      if (warten > 0) await this.sleep(warten);
    }
    this.#letzterAufruf = this.now();
    this.#aufrufeHeute += 1;

    const url = new URL('https://www.alphavantage.co/query');
    url.search = new URLSearchParams({ function: 'TIME_SERIES_DAILY', symbol: ticker, outputsize: 'compact', apikey: this.#apiKey }).toString();
    const daten = await holeJson(url, { fetchFn: this.#fetch });
    if (daten.Note || daten.Information || daten['Error Message']) {
      throw new Error(`Alpha Vantage: ${String(daten.Note || daten.Information || daten['Error Message']).slice(0, 300)}`);
    }
    const serie = daten['Time Series (Daily)'];
    if (!serie || typeof serie !== 'object') throw new Error(`Alpha-Vantage-Kursdaten für ${ticker} fehlen.`);
    return Object.entries(serie).map(([tag, werte]) => {
      const schlusskurs = Number(werte['4. close']);
      if (!Number.isFinite(schlusskurs) || schlusskurs <= 0) throw new Error(`Ungültiger Schlusskurs für ${ticker} am ${tag}.`);
      return { ticker, handelstag: zeitpunkt(tag), schlusskurs, quelle: 'Alpha Vantage' };
    }).sort((a, b) => a.handelstag - b.handelstag);
  }
}
