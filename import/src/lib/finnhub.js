import { holeJson, zeitpunkt, hashText } from './provider.js';
import { reserviereApiAbruf } from './import_speicher.js';

export class FinnhubClient {
  #apiKey;
  #fetch;
  #reserviere;

  constructor({ apiKey, fetchFn = fetch, reserveCall = reserviereApiAbruf }) {
    if (!apiKey) throw new Error('FINNHUB_API_KEY fehlt.');
    this.#apiKey = apiKey;
    this.#fetch = fetchFn;
    this.#reserviere = reserveCall;
  }

  async #get(url) {
    await this.#reserviere('Finnhub', { minutenLimit: 60 });
    const separator = url.includes('?') ? '&' : '?';
    return holeJson(
      `${url}${separator}token=${encodeURIComponent(this.#apiKey)}`,
      { fetchFn: this.#fetch },
    );
  }

  async nachrichten(ticker, { from, to } = {}) {
    const params = new URLSearchParams({ symbol: ticker });
    if (from) params.set('from', from);
    if (to) params.set('to', to);

    const daten = await this.#get(
      `https://finnhub.io/api/v1/company-news?${params}`,
    );
    if (!Array.isArray(daten)) {
      throw new Error(`Ungültige Finnhub-Antwort für ${ticker}.`);
    }

    return daten
      .filter((n) => n &&
        typeof n.headline === 'string' &&
        n.headline.trim() &&
        Number.isFinite(Number(n.datetime)) &&
        Number(n.datetime) > 0)
      .map((n) => ({
        ticker,
        ueberschrift: n.headline.trim().slice(0, 500),
        zusammenfassung: n.summary ? String(n.summary).slice(0, 2000) : null,
        quelle: String(n.source || 'Finnhub').slice(0, 100),
        url: n.url ? String(n.url).slice(0, 1000) : null,
        veroeffentlicht_am: zeitpunkt(Number(n.datetime) * 1000),
        inhalt_hash: hashText(`${ticker}|${n.headline}|${n.summary || ''}`),
        quelle_typ: 'API',
      }));
  }
}
