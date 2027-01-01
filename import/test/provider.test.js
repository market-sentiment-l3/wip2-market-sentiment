import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FinnhubClient } from '../src/lib/finnhub.js';
import { AlphaVantageClient } from '../src/lib/alpha_vantage.js';
import { importiereNachrichten } from '../src/lib/import_ablauf.js';

const emptyFinnhub = () => ({ ok: true, json: async () => [] });
const emptyAlpha = () => ({ ok: true, json: async () => ({ 'Time Series (Daily)': { '2026-12-30': { '4. close': '123.4500' } } }) });

test('Finnhub mappt News-Felder und erzeugt SHA-256-Hash', async () => {
  const client = new FinnhubClient({ apiKey: 'test', fetchFn: async () => ({ ok: true, json: async () => [{ headline: 'Titel', summary: 'Text', source: 'Quelle', datetime: 1700000000, url: 'https://example.test/a' }] }) });
  const [news] = await client.nachrichten('ABC');
  assert.equal(news.ticker, 'ABC');
  assert.equal(news.ueberschrift, 'Titel');
  assert.equal(news.zusammenfassung, 'Text');
  assert.equal(news.quelle, 'Quelle');
  assert.equal(news.url, 'https://example.test/a');
  assert.ok(news.veroeffentlicht_am instanceof Date);
  assert.equal(news.quelle_typ, 'API');
  assert.match(news.inhalt_hash, /^[a-f0-9]{64}$/);
});

test('Finnhub wartet mindestens 1.001 Sekunden zwischen Abrufen', async () => {
  let zeit = 1_000_000;
  const aufrufe = [];
  const client = new FinnhubClient({
    apiKey: 'test',
    now: () => zeit,
    sleepFn: async (ms) => { zeit += ms; },
    fetchFn: async () => { aufrufe.push(zeit); return emptyFinnhub(); },
  });
  await client.nachrichten('A');
  await client.nachrichten('B');
  assert.ok(aufrufe[1] - aufrufe[0] >= 1001);
});

test('Finnhub behandelt HTTP-Fehler als Fehler dieses Tickers', async () => {
  const client = new FinnhubClient({ apiKey: 'test', fetchFn: async () => ({ ok: false, status: 429 }) });
  await assert.rejects(client.nachrichten('ABC'), /HTTP 429/);
});

test('Alpha Vantage mappt tägliche Schlusskurse', async () => {
  const client = new AlphaVantageClient({ apiKey: 'test', fetchFn: async () => emptyAlpha() });
  const [kurs] = await client.kurse('ABC');
  assert.equal(kurs.ticker, 'ABC');
  assert.equal(kurs.schlusskurs, 123.45);
  assert.equal(kurs.quelle, 'Alpha Vantage');
  assert.ok(kurs.handelstag instanceof Date);
});

test('Alpha Vantage hält fünf Aufrufe pro Minute und maximal 25 am Tag ein', async () => {
  let zeit = Date.parse('2027-01-01T10:00:00Z');
  const aufrufe = [];
  const client = new AlphaVantageClient({
    apiKey: 'test',
    now: () => zeit,
    sleepFn: async (ms) => { zeit += ms; },
    fetchFn: async () => { aufrufe.push(zeit); return emptyAlpha(); },
  });
  for (let i = 0; i < 25; i++) await client.kurse(`T${i}`);
  await assert.rejects(client.kurse('T26'), (err) => err.code === 'ALPHA_VANTAGE_DAILY_LIMIT');
  assert.equal(aufrufe.length, 25);
  for (let i = 1; i < aufrufe.length; i++) assert.ok(aufrufe[i] - aufrufe[i - 1] >= 12_100);
});

test('Alpha Vantage erkennt Rate-Limit-Antworten', async () => {
  const client = new AlphaVantageClient({ apiKey: 'test', fetchFn: async () => ({ ok: true, json: async () => ({ Note: 'API call frequency exceeded' }) }) });
  await assert.rejects(client.kurse('ABC'), /frequency exceeded/);
});

test('Finnhub-Import setzt nach Fehler bei einem Wertpapier mit dem nächsten fort', async () => {
  const fehler = [];
  const gespeichert = [];
  const ergebnis = await importiereNachrichten({ error: (...args) => fehler.push(args) }, {
    beobachteteWertpapiere: async () => [{ wertpapier_id: 1, ticker: 'BAD' }, { wertpapier_id: 2, ticker: 'OK' }],
    client: { nachrichten: async (ticker) => { if (ticker === 'BAD') throw new Error('temporärer Fehler'); return [{ headline: 'Test' }]; } },
    beginneImport: async () => 99,
    speichereNachricht: async (_pool, _lauf, id) => { gespeichert.push(id); return true; },
    beendeImport: async (_id, daten) => assert.deepEqual(daten, { gelesen: 1, gespeichert: 1, duplikate: 0, fehlerhaft: 1 }),
  });
  assert.equal(ergebnis.fehlerhaft, 1);
  assert.deepEqual(gespeichert, [2]);
  assert.equal(fehler.length, 1);
});
