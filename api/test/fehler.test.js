import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiFehler, fehlerAntwort, mitFehlerbehandlung } from '../src/lib/fehler.js';

const kontext = () => {
  const protokoll = [];
  return { functionName: 'test', protokoll, error: (...a) => protokoll.push(a), warn: (...a) => protokoll.push(a) };
};

test('fehlerAntwort hat das einheitliche Format', () => {
  assert.deepEqual(fehlerAntwort(404, 'NICHT_GEFUNDEN', 'Gibt es nicht'), {
    status: 404,
    jsonBody: { fehler: 'Gibt es nicht', code: 'NICHT_GEFUNDEN' },
  });
});

test('ApiFehler wird zur passenden Antwort', async () => {
  const handler = mitFehlerbehandlung(async () => {
    throw new ApiFehler(409, 'DOPPELT', 'Schon vorhanden');
  });
  const antwort = await handler({}, kontext());
  assert.equal(antwort.status, 409);
  assert.deepEqual(antwort.jsonBody, { fehler: 'Schon vorhanden', code: 'DOPPELT' });
});

test('Unerwarteter Fehler wird zu 500 ohne technische Details', async () => {
  const k = kontext();
  const handler = mitFehlerbehandlung(async () => {
    throw new Error('Login failed for user geheim');
  });
  const antwort = await handler({}, k);
  assert.equal(antwort.status, 500);
  assert.equal(antwort.jsonBody.code, 'SERVERFEHLER');
  assert.doesNotMatch(JSON.stringify(antwort), /geheim/);
  assert.equal(k.protokoll.length, 1, 'Ursache steht im Protokoll');
});

test('Erfolgreiche Antworten bleiben unverändert', async () => {
  const handler = mitFehlerbehandlung(async () => ({ status: 200, jsonBody: { a: 1 } }));
  assert.deepEqual(await handler({}, kontext()), { status: 200, jsonBody: { a: 1 } });
});
