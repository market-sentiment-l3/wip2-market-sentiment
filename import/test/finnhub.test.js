import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FinnhubClient } from '../src/lib/finnhub.js';
import { importiereNachrichten } from '../src/lib/finnhub_import.js';

test('Finnhub mappt Überschrift, Zusammenfassung, Quelle, Zeit, URL und Ticker', async () => {
  const reservierungen = [];
  let aufgerufeneUrl;
  const client = new FinnhubClient({
    apiKey: 'test',
    now: () => new Date('2027-01-01T10:00:00.000Z'),
    reserveCall: async (...args) => reservierungen.push(args),
    fetchFn: async (url) => {
      aufgerufeneUrl = String(url);
      return {
        ok: true,
        json: async () => [{
          headline: 'Titel',
          summary: 'Zusammenfassung',
          source: 'Nachrichtenquelle',
          datetime: 1700000000,
          url: 'https://example.test/article',
        }],
      };
    },
  });

  const [news] = await client.nachrichten('ABC');
  const query = new URL(aufgerufeneUrl).searchParams;
  assert.equal(query.get('symbol'), 'ABC');
  assert.equal(query.get('from'), '2026-12-02');
  assert.equal(query.get('to'), '2027-01-01');
  assert.equal(news.ticker, 'ABC');
  assert.equal(news.ueberschrift, 'Titel');
  assert.equal(news.zusammenfassung, 'Zusammenfassung');
  assert.equal(news.quelle, 'Nachrichtenquelle');
  assert.equal(news.url, 'https://example.test/article');
  assert.equal(news.veroeffentlicht_am.toISOString(), '2023-11-14T22:13:20.000Z');
  assert.equal(news.quelle_typ, 'API');
  assert.match(news.inhalt_hash, /^[a-f0-9]{64}$/);
  assert.deepEqual(reservierungen, [['Finnhub', { minutenLimit: 60 }]]);
});

test('Finnhub akzeptiert einen ausdrücklich vorgegebenen Zeitraum', async () => {
  let aufgerufeneUrl;
  const client = new FinnhubClient({
    apiKey: 'test',
    reserveCall: async () => {},
    fetchFn: async (url) => {
      aufgerufeneUrl = String(url);
      return { ok: true, json: async () => [] };
    },
  });

  await client.nachrichten('ABC', { from: '2026-12-20', to: '2026-12-31' });
  const query = new URL(aufgerufeneUrl).searchParams;
  assert.equal(query.get('from'), '2026-12-20');
  assert.equal(query.get('to'), '2026-12-31');
});

test('Finnhub weist ungültige Datumsangaben und umgekehrte Zeiträume zurück', async () => {
  const client = new FinnhubClient({
    apiKey: 'test',
    reserveCall: async () => {},
    fetchFn: async () => ({ ok: true, json: async () => [] }),
  });

  await assert.rejects(client.nachrichten('ABC', { from: '2026-02-31', to: '2026-03-01' }), /kein gültiges Datum/);
  await assert.rejects(client.nachrichten('ABC', { from: '2026-12-31', to: '2026-12-20' }), /from darf nicht nach to liegen/);
});

test('Finnhub verwirft Datensätze ohne gültige Pflichtfelder', async () => {
  const client = new FinnhubClient({
    apiKey: 'test',
    reserveCall: async () => {},
    fetchFn: async () => ({
      ok: true,
      json: async () => [
        { headline: 'Ohne Datum' },
        { headline: '', datetime: 1700000000 },
        { headline: 'Falsches Datum', datetime: 'kein-zeitpunkt' },
      ],
    }),
  });
  assert.deepEqual(await client.nachrichten('ABC'), []);
});

test('Finnhub-Fehler werden ohne API-Schlüssel oder URL-Query weitergegeben', async () => {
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

test('Finnhub-Prozess macht nach einem Wertpapierfehler mit dem nächsten weiter', async () => {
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
          return [{ ueberschrift: 'Test' }];
        },
      },
      beginneImport: async () => 99,
      speichereNachricht: async (_lauf, id) => {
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

test('fehlender Finnhub-Schlüssel wird vor dem Provider-Aufruf abgewiesen', async () => {
  const vorher = process.env.FINNHUB_API_KEY;
  delete process.env.FINNHUB_API_KEY;
  try {
    await assert.rejects(
      importiereNachrichten({ error() {} }, {
        beobachteteWertpapiere: async () => [{ wertpapier_id: 1, ticker: 'ABC' }],
      }),
      /FINNHUB_API_KEY fehlt/,
    );
  } finally {
    if (vorher === undefined) delete process.env.FINNHUB_API_KEY;
    else process.env.FINNHUB_API_KEY = vorher;
  }
});
