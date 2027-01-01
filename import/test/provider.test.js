import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FinnhubClient } from '../src/lib/finnhub.js';
import { AlphaVantageClient } from '../src/lib/alpha_vantage.js';

test('Finnhub ordnet die News dem Ticker zu und mappt Pflichtfelder', async () => {
  const client = new FinnhubClient({ apiKey: 'test', fetchFn: async () => ({ ok: true, json: async () => [{ headline: 'Titel', summary: 'Text', source: 'Quelle', datetime: 1700000000, url: 'https://example.test/a' }] }) });
  const [news] = await client.nachrichten('ABC');
  assert.equal(news.ticker, 'ABC');
  assert.equal(news.ueberschrift, 'Titel');
  assert.equal(news.zusammenfassung, 'Text');
  assert.equal(news.quelle, 'Quelle');
  assert.equal(news.url, 'https://example.test/a');
  assert.ok(news.veroeffentlicht_am instanceof Date);
  assert.equal(news.quelle_typ, 'API');
});

test('Finnhub bricht bei API-Fehler nicht mit unklarer Antwort ab', async () => {
  const client = new FinnhubClient({ apiKey: 'test', fetchFn: async () => ({ ok: false, status: 429 }) });
  await assert.rejects(client.nachrichten('ABC'), /HTTP 429/);
});

test('Alpha Vantage importiert tägliche Schlusskurse', async () => {
  const client = new AlphaVantageClient({ apiKey: 'test', fetchFn: async () => ({ ok: true, json: async () => ({ 'Time Series (Daily)': { '2026-12-30': { '4. close': '123.4500' } } }) }) });
  const [kurs] = await client.kurse('ABC');
  assert.equal(kurs.ticker, 'ABC');
  assert.equal(kurs.schlusskurs, 123.45);
  assert.equal(kurs.quelle, 'Alpha Vantage');
});

test('Alpha Vantage erkennt Rate-Limit-Antwort und Kontingent', async () => {
  let aufrufe = 0;
  const client = new AlphaVantageClient({ apiKey: 'test', fetchFn: async () => { aufrufe++; return { ok: true, json: async () => ({ Note: 'API call frequency exceeded' }) }; }, now: () => Date.parse('2027-01-01T10:00:00Z') });
  await assert.rejects(client.kurse('A'), /frequency exceeded/);
  assert.equal(aufrufe, 1);
});
