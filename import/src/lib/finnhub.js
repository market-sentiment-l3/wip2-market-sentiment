import { holeJson, zeitpunkt, hashText } from './provider.js';

const MIN_ABSTAND_MS = 1001; // mit Sicherheitsabstand höchstens 60 Abrufe pro Minute.

export class FinnhubClient {
  #apiKey;
  #fetch;
  #letzterAufruf = null;

  constructor({ apiKey, fetchFn = fetch, now = () => Date.now(), sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    if (!apiKey) throw new Error('FINNHUB_API_KEY fehlt.');
    this.#apiKey = apiKey;
    this.#fetch = fetchFn;
    this.now = now;
    this.sleep = sleepFn;
  }

  async #get(url) {
    if (this.#letzterAufruf !== null) {
      const warten = MIN_ABSTAND_MS - (this.now() - this.#letzterAufruf);
      if (warten > 0) await this.sleep(warten);
    }
    this.#letzterAufruf = this.now();
    const separator = url.includes('?') ? '&' : '?';
    return holeJson(`${url}${separator}token=${encodeURIComponent(this.#apiKey)}`, { fetchFn: this.#fetch });
  }

  async nachrichten(ticker, { from, to } = {}) {
    const params = new URLSearchParams({ symbol: ticker });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const daten = await this.#get(`https://finnhub.io/api/v1/company-news?${params}`);
    if (!Array.isArray(daten)) throw new Error(`Ungültige Finnhub-Antwort für ${ticker}.`);
    return daten.filter((n) => n.headline && n.datetime).map((n) => {
      const veroeffentlicht = zeitpunkt(Number(n.datetime) * 1000);
      return {
        ticker,
        ueberschrift: String(n.headline).slice(0, 500),
        zusammenfassung: n.summary ? String(n.summary).slice(0, 2000) : null,
        quelle: String(n.source || 'Finnhub').slice(0, 100),
        url: n.url || null,
        veroeffentlicht_am: veroeffentlicht,
        inhalt_hash: hashText(`${ticker}| ${n.headline}| ${n.summary || ''}`),
        quelle_typ: 'API',
      };
    });
  }
}
