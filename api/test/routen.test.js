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
    assert.equal(antwort.jsonBody.fehler.code, 'DATENBANK_NICHT_KONFIGURIERT');
  } finally {
    if (gesichert.server) process.env.SQL_SERVER = gesichert.server;
    if (gesichert.db) process.env.SQL_DATABASE = gesichert.db;
  }
});

test('/api/methodik liefert die Werte der Seite Sentiment-Analyse', async () => {
  const antwort = await mitFehlerbehandlung(methodik)(anfrage('methodik'), kontext);
  assert.equal(antwort.status, 200);
  const m = antwort.jsonBody;
  assert.equal(m.bewertung.schritte.length, 6);
  assert.deepEqual(m.bewertung.schwellen, { positiv: 0.05, negativ: -0.05 });
  assert.equal(m.gewichtung.nachrichten + m.gewichtung.kurs, 1);
  assert.equal(m.gewichtung.halbwertszeitTage, 7);
  assert.equal(m.gewichtung.mindestanzahlNachrichten, 5);
  assert.deepEqual(m.skala, { min: 0, neutral: 50, max: 100 });
  assert.equal(m.kalibrierung.uebereinstimmungProzent, null);
  assert.ok(Object.isFrozen(METHODIK));
});
