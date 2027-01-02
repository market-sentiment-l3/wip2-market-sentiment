import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { istVerbindungsfehler, ohneBenutzer } from '../src/lib/datenbank.js';
import { datenbankKonfiguration } from '../src/lib/einstellungen.js';
import { ApiFehler, mitFehlerbehandlung } from '../src/lib/fehler.js';

// Azure Static Web Apps beendet jeden API-Aufruf nach 45 Sekunden mit einem eigenen 500.
const LIMIT_AZURE_MS = 45_000;
const ENV = { SQL_SERVER: '127.0.0.1', SQL_DATABASE: 'x', SQL_AUTH: 'sql', SQL_USER: 'u', SQL_PASSWORD: 'p' };

test('Verbindungsfehler werden erkannt', () => {
  assert.ok(istVerbindungsfehler({ name: 'ConnectionError', code: 'ELOGIN' }));
  assert.ok(istVerbindungsfehler({ name: 'RequestError', code: 'ECONNCLOSED' }));
  assert.ok(istVerbindungsfehler({ name: 'RequestError', code: 'EREQUEST', number: 40613 }), 'Datenbank pausiert (Azure)');
  assert.ok(istVerbindungsfehler({ name: 'RequestError', code: 'EREQUEST', originalError: { number: 40501 } }));
});

test('Andere Fehler bleiben 500', () => {
  assert.ok(!istVerbindungsfehler({ name: 'RequestError', code: 'EREQUEST', number: 208 }), 'Tabelle fehlt');
  assert.ok(!istVerbindungsfehler({ name: 'RequestError', code: 'EREQUEST', number: 2627 }), 'Doppelter Schlüssel');
  assert.ok(!istVerbindungsfehler(new Error('Programmierfehler')));
  assert.ok(!istVerbindungsfehler(new ApiFehler(404, 'NICHT_GEFUNDEN', 'x')));
  assert.ok(!istVerbindungsfehler(undefined));
});

test('Wartezeit auf eine Verbindung aus dem Pool abgelaufen: Verbindungsfehler', () => {
  class TimeoutError extends Error {} // wie im Paket tarn, das der Pool verwendet
  assert.ok(istVerbindungsfehler(new TimeoutError('Failed to acquire a connection from the pool')));
});

test('Wartezeiten bleiben zusammen unter dem Limit von Azure (MS-86)', () => {
  const k = datenbankKonfiguration(ENV);
  assert.ok(k.connectionTimeout + k.pool.acquireTimeoutMillis + k.requestTimeout < LIMIT_AZURE_MS);
  assert.ok(k.connectionTimeout < k.pool.acquireTimeoutMillis, 'der genauere Verbindungsfehler kommt zuerst');
  assert.equal(k.options.maxRetriesOnTransientErrors, 0);
});

test('Datenbank nimmt die Verbindung an, antwortet aber nicht: 503 vor dem Limit von Azure (MS-86)', async (t) => {
  const verbindungen = new Set();
  const server = net.createServer((s) => { verbindungen.add(s); s.on('error', () => {}); });
  await new Promise((fertig) => server.listen(0, '127.0.0.1', fertig));
  const env = { ...ENV, SQL_PORT: String(server.address().port) };
  const vorher = Object.fromEntries(Object.keys(env).map((n) => [n, process.env[n]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [n, v] of Object.entries(vorher)) {
      if (v === undefined) delete process.env[n]; else process.env[n] = v;
    }
    verbindungen.forEach((s) => s.destroy());
    server.close();
  });

  const start = Date.now();
  const abfrage = mitFehlerbehandlung(() => ohneBenutzer((a) => a().query('SELECT 1')));
  const antwort = await abfrage({}, { functionName: 'test', warn() {}, error() {} });
  assert.equal(antwort.status, 503);
  assert.equal(antwort.jsonBody.code, 'DATENBANK_NICHT_ERREICHBAR');
  assert.ok(Date.now() - start < 20_000);
});
