import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FinnhubClient } from '../src/lib/finnhub.js';
import { AlphaVantageClient } from '../src/lib/alpha_vantage.js';
import { importiereNachrichten, importiereKurse } from '../src/lib/import_ablauf.js';

const emptyFinnhub = () => ({ ok: true, json: async () => [] });
const emptyAlpha = () => ({
  ok: true,
  json: async () => ({
    'Time Series (Daily)': {
      '2026-12-30': { '4. close': '123.4500' },
      '2026-12-29': { '4. close': '120.0000' },
    },
  }),
});

test('Finnhub mappt News-Felder, Ticker, Zeitstempel und SHA-256-Hash', async () => {
  const reservierungen = [];
  const client = new FinnhubClient({
    apiKey: 'test',
    reserveCall: async (...args) => reservierungen.push(args),
    fetchFn: async () => ({
      ok: true,
      json: async () => [
        {
          headline: 'Titel',
          summary: 'Text',
          source: 'Quelle',
          datetime: 1700000000,
          url: 'https://example.test/a',
        },
        { headline: 'unvollständig', datetime: 'kein-zeitpunkt' },
      ],
    }),
  });

  const [news] = await client.nachrichten('ABC');
  assert.equal(news.ticker, 'ABC');
  assert.equal(news.ueberschrift, 'Titel');
  assert.equal(news.zusammenfassung, 'Text');
  assert.equal(news.quelle, 'Quelle');
  assert.equal(news.url, 'https://example.test/a');
  assert.ok(news.veroeffentlicht_am instanceof Date);
  assert.equal(news.quelle_typ, 'API');
  assert.match(news.inhalt_hash, /^[a-f0-9]{64}$/);
  assert.deepEqual(reservierungen, [['Finnhub', { minutenLimit: 60 }]]);
});

test('Finnhub behandelt HTTP-Fehler als Fehler dieses Tickers', async () => {
  const client = new FinnhubClient({
    apiKey: 'test',
    reserveCall: async () => {},
    fetchFn: async () => ({ ok: false, status: 429 }),
  });
  await assert.rejects(client.nachrichten('ABC'), /HTTP 429/);
});

test('Finnhub protokolliert Provider-Netzwerkfehler ohne API-URL oder Schlüssel', async () => {
  const client = new FinnhubClient({
    apiKey: 'geheimer-test-schluessel',
    reserveCall: async () => {},
    fetchFn: async () => { throw new Error('Socket error'); },
  });
  await assert.rejects(client.nachrichten('ABC'), (err) => {
    assert.equal(err.message, 'Datenquelle konnte nicht erreicht werden.');
    assert.equal(err.message.includes('geheimer-test-schluessel'), false);
    return true;
  });
});

test('Alpha Vantage mappt tägliche Schlusskurse und reserviert 5/min sowie 25/24h', async () => {
  const reservierungen = [];
  const client = new AlphaVantageClient({
    apiKey: 'test',
    reserveCall: async (...args) => reservierungen.push(args),
    fetchFn: async () => emptyAlpha(),
  });

  const kurse = await client.kurse('ABC');
  assert.equal(kurse.length, 2);
  assert.equal(kurse[0].ticker, 'ABC');
  assert.equal(kurse[0].schlusskurs, 120);
  assert.equal(kurse[0].quelle, 'Alpha Vantage');
  assert.ok(kurse[0].handelstag instanceof Date);
  assert.deepEqual(reservierungen, [['Alpha Vantage', { minutenLimit: 5, tagesLimit: 25 }]]);
});

test('Alpha Vantage beendet bei Provider-Quota-Hinweis mit eigenem Fehlercode', async () => {
  const client = new AlphaVantageClient({
    apiKey: 'test',
    reserveCall: async () => {},
    fetchFn: async () => ({ ok: true, json: async () => ({ Note: 'API call frequency exceeded' }) }),
  });
  await assert.rejects(client.kurse('ABC'), (err) => err.code === 'ALPHA_VANTAGE_PROVIDER_LIMIT');
});

test('Finnhub-Import setzt nach Fehler bei einem Wertpapier mit dem nächsten fort', async () => {
  const fehler = [];
  const gespeichert = [];
  const ergebnis = await importiereNachrichten(
    { error: (...args) => fehler.push(args) },
    {
      beobachteteWertpapiere: async () => [
        { wertpapier_id: 1, ticker: 'BAD' },
        { wertpapier_id: 2, ticker: 'OK' },
      ],
      client: {
        nachrichten: async (ticker) => {
          if (ticker === 'BAD') throw new Error('temporärer Fehler');
          return [{ headline: 'Test' }];
        },
      },
      beginneImport: async () => 99,
      speichereNachricht: async (_pool, _lauf, id) => {
        gespeichert.push(id);
        return true;
      },
      beendeImport: async (_id, daten) => assert.deepEqual(daten, {
        gelesen: 1, gespeichert: 1, duplikate: 0, fehlerhaft: 1,
      }),
    },
  );

  assert.equal(ergebnis.fehlerhaft, 1);
  assert.deepEqual(gespeichert, [2]);
  assert.equal(fehler.length, 1);
});

test('Alpha-Vantage-Tageslimit stoppt weitere Ticker, protokolliert den Lauf', async () => {
  const fehler = [];
  const abgefragt = [];
  let protokoll;
  const ergebnis = await importiereKurse(
    { error: (...args) => fehler.push(args) },
    {
      beobachteteWertpapiere: async () => [
        { wertpapier_id: 1, ticker: 'A' },
        { wertpapier_id: 2, ticker: 'B' },
      ],
      client: {
        kurse: async (ticker) => {
          abgefragt.push(ticker);
          const err = new Error('Tageslimit');
          err.code = 'ALPHA_VANTAGE_DAILY_LIMIT';
          throw err;
        },
      },
      beginneImport: async () => 100,
      beendeImport: async (_id, daten) => { protokoll = daten; },
    },
  );

  assert.deepEqual(abgefragt, ['A']);
  assert.equal(ergebnis.fehlerhaft, 1);
  assert.equal(fehler.length, 1);
  assert.deepEqual(protokoll, { gelesen: 0, gespeichert: 0, fehlerhaft: 1 });
});
