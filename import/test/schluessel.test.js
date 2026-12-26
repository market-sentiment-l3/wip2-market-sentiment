import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schluessel } from '../src/lib/schluessel.js';

test('vorhandener Schlüssel wird geliefert', () => {
  assert.equal(schluessel('X', { X: ' abc ' }), 'abc');
});

test('fehlender Schlüssel und nicht aufgelöster Key-Vault-Verweis ergeben einen klaren Fehler', () => {
  for (const wert of [undefined, '', '@Microsoft.KeyVault(SecretUri=https://beispiel/secrets/x/)']) {
    assert.throws(() => schluessel('X', { X: wert }), /X fehlt/);
  }
});
