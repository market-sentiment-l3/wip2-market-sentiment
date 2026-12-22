import { test } from 'node:test';
import assert from 'node:assert/strict';
import { istVerbindungsfehler } from '../src/lib/datenbank.js';
import { ApiFehler } from '../src/lib/fehler.js';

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
