import { test } from 'node:test';
import assert from 'node:assert/strict';
import functions from '@azure/functions';
import { mitFehlerbehandlung } from '../src/lib/fehler.js';
import { health } from '../src/routen/health.js';
import { methodik, METHODIK } from '../src/routen/methodik.js';

const { HttpRequest } = functions;
const kontext = { functionName: 'test', error() {}, warn() {} };
const anfrage = (pfad) => new HttpRequest({ url: `http://localhost:7071/api/${pfad}`, method: 'GET' });

test('/api/health antwortet ohne Datenbank', async () => {
  const antwort = await mitFehlerbehandlung(health)(anfrage('health'), kontext);
  assert.equal(antwort.status, 200);
  assert.equal(antwort.jsonBody.status, 'ok');
  assert.ok(!Number.isNaN(Date.parse(antwort.jsonBody.zeit)));
});

test('/api/health?pruefen=datenbank ohne Einstellungen liefert 503 im Fehlerformat', async () => {
  const gesichert = { server: process.env.SQL_SERVER, db: process.env.SQL_DATABASE };
  delete process.env.SQL_SERVER;
  delete process.env.SQL_DATABASE;
  try {
    const antwort = await mitFehlerbehandlung(health)(anfrage('health?pruefen=datenbank'), kontext);
    assert.equal(antwort.status, 503);
    assert.equal(antwort.jsonBody.code, 'DATENBANK_NICHT_KONFIGURIERT');
    assert.equal(typeof antwort.jsonBody.fehler, 'string');
  } finally {
    if (gesichert.server) process.env.SQL_SERVER = gesichert.server;
    if (gesichert.db) process.env.SQL_DATABASE = gesichert.db;
  }
});

test('/api/methodik liefert die Werte für LF-26 auch ohne Datenbank', async () => {
  const gesichert = process.env.SQL_SERVER;
  delete process.env.SQL_SERVER;
  try {
    const antwort = await mitFehlerbehandlung(methodik)(anfrage('methodik'), kontext);
    assert.equal(antwort.status, 200);
    const m = antwort.jsonBody;
    assert.deepEqual(m.quellen.map((q) => q.name), ['Finnhub', 'RSS', 'Alpha Vantage']);
    assert.ok(m.quellen.every((q) => q.letzter_import === null));
    assert.equal(m.verfahren.version, '1.0');
    assert.equal(m.verfahren.schritte.length, 6);
    assert.deepEqual(m.schwellen, { positiv: 0.05, negativ: -0.05 });
    assert.equal(m.gewichtung.nachrichten + m.gewichtung.kurse, 1);
    assert.equal(m.gewichtung.halbwertszeit_tage, 7);
    assert.equal(m.gewichtung.mindestanzahl_nachrichten, 5);
    assert.deepEqual(m.skala, { min: 0, neutral: 50, max: 100 });
    assert.equal(m.kalibrierung.trefferquote_prozent, null);
    assert.equal(m.lexikon.groesse, null);
    assert.ok(Object.isFrozen(METHODIK));
  } finally {
    if (gesichert) process.env.SQL_SERVER = gesichert;
  }
});
