import { holeJson, zeitpunkt, hashText } from './provider.js';
import { reserviereApiAbruf } from './import_speicher.js';

function pruefeDatum(value, feld) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value || '')) {
    throw new Error(`Finnhub: ${feld} muss das Format YYYY-MM-DD haben.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`Finnhub: ${feld} ist kein gültiges Datum.`);
  }
  return value;
}

export class FinnhubClient {
  #apiKey;
  #fetch;
  #reserviere;
  #now;

  constructor({ apiKey, fetchFn = fetch, reserveCall = reserviereApiAbruf, now = () => new Date() }) {
    if (!apiKey) throw new Error('FINNHUB_API_KEY fehlt.');
    this.#apiKey = apiKey;
    this.#fetch = fetchFn;
    this.#reserviere = reserveCall;
    this.#now = now;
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
    // Finnhub verlangt beide Datumsparameter. Ohne Vorgabe holen wir die letzten 30 Tage.
    const heute = this.#now().toISOString().slice(0, 10);
    const bis = pruefeDatum(to || heute, 'to');
    const standardVon = new Date(`${bis}T00:00:00.000Z`);
    standardVon.setUTCDate(standardVon.getUTCDate() - 30);
    const von = pruefeDatum(from || standardVon.toISOString().slice(0, 10), 'from');

    if (von > bis) {
      throw new Error('Finnhub: from darf nicht nach to liegen.');
    }

    const params = new URLSearchParams({ symbol: ticker, from: von, to: bis });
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
