import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AlphaVantageClient } from '../src/lib/alpha_vantage.js';
import { importiereKurse } from '../src/lib/alpha_vantage_import.js';

const kursAntwort = () => ({
  ok: true,
  json: async () => ({
    'Meta Data': { '2. Symbol': 'ABC' },
    'Time Series (Daily)': {
      '2026-12-30': {
        '1. open': '121.0000',
        '2. high': '125.0000',
        '3. low': '120.0000',
        '4. close': '123.4500',
        '5. volume': '100000',
      },
      '2026-12-29': {
        '1. open': '118.0000',
        '2. high': '122.0000',
        '3. low': '117.0000',
        '4. close': '120.0000',
        '5. volume': '90000',
      },
    },
  }),
});

test('Alpha Vantage mappt tägliche Schlusskurse und reserviert 5/min sowie 25/24h', async () => {
  const reservierungen = [];
  const client = new AlphaVantageClient({
    apiKey: 'test',
    reserveCall: async (...args) => reservierungen.push(args),
    fetchFn: async () => kursAntwort(),
  });

  const kurse = await client.kurse('ABC');

  assert.equal(kurse.length, 2);
  assert.equal(kurse[0].ticker, 'ABC');
  assert.equal(kurse[0].handelstag.toISOString().slice(0, 10), '2026-12-29');
  assert.equal(kurse[0].schlusskurs, 120);
  assert.equal(kurse[0].quelle, 'Alpha Vantage');
  assert.deepEqual(reservierungen, [[
    'Alpha Vantage',
    { minutenLimit: 5, tagesLimit: 25 },
  ]]);
});

test('Alpha Vantage meldet API- und Kontingentfehler mit einem eindeutigen Fehlercode', async () => {
  const client = new AlphaVantageClient({
    apiKey: 'test',
    reserveCall: async () => {},
    fetchFn: async () => ({
      ok: true,
      json: async () => ({ Note: 'API call frequency exceeded' }),
    }),
  });

  await assert.rejects(
    client.kurse('ABC'),
    (err) => err.code === 'ALPHA_VANTAGE_PROVIDER_LIMIT',
  );
});

test('Alpha Vantage weist ungültige oder fehlende Schlusskurse zurück', async () => {
  const client = new AlphaVantageClient({
    apiKey: 'test',
    reserveCall: async () => {},
    fetchFn: async () => ({
      ok: true,
      json: async () => ({
        'Time Series (Daily)': {
          '2026-12-30': { '4. close': 'not-a-price' },
        },
      }),
    }),
  });

  await assert.rejects(client.kurse('ABC'), /Ungültiger Schlusskurs/);
});

test('Kursimport stoppt nach Erreichen des globalen Tageslimits und protokolliert den Lauf', async () => {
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
      beginneImport: async () => 101,
      speichereKurs: async () => {},
      beendeImport: async (_id, daten) => { protokoll = daten; },
    },
  );

  assert.deepEqual(abgefragt, ['A']);
  assert.equal(ergebnis.fehlerhaft, 1);
  assert.equal(fehler.length, 1);
  assert.deepEqual(protokoll, {
    gelesen: 0,
    gespeichert: 0,
    fehlerhaft: 1,
  });
});

test('Ein einzelner Kursimportfehler verhindert den Import weiterer Wertpapiere nicht', async () => {
  const abgefragt = [];
  const gespeichert = [];
  const fehler = [];

  const ergebnis = await importiereKurse(
    { error: (...args) => fehler.push(args) },
    {
      beobachteteWertpapiere: async () => [
        { wertpapier_id: 1, ticker: 'BAD' },
        { wertpapier_id: 2, ticker: 'OK' },
      ],
      client: {
        kurse: async (ticker) => {
          abgefragt.push(ticker);
          if (ticker === 'BAD') throw new Error('temporärer Fehler');
          return [{
            ticker: 'OK',
            handelstag: new Date('2026-12-30T00:00:00.000Z'),
            schlusskurs: 123.45,
            quelle: 'Alpha Vantage',
          }];
        },
      },
      beginneImport: async () => 102,
      speichereKurs: async (wertpapierId, kurs) => gespeichert.push([wertpapierId, kurs.schlusskurs]),
      beendeImport: async (_id, daten) => assert.deepEqual(daten, {
        gelesen: 1,
        gespeichert: 1,
        fehlerhaft: 1,
      }),
    },
  );

  assert.deepEqual(abgefragt, ['BAD', 'OK']);
  assert.deepEqual(gespeichert, [[2, 123.45]]);
  assert.equal(fehler.length, 1);
  assert.equal(ergebnis.fehlerhaft, 1);
});
