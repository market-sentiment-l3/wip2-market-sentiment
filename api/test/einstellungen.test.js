import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiFehler } from '../src/lib/fehler.js';
import { datenbankKonfiguration, datenbankKonfiguriert } from '../src/lib/einstellungen.js';

const basis = { SQL_SERVER: 'sql-test.database.windows.net', SQL_DATABASE: 'db' };

test('ohne Server gilt die Datenbank als nicht konfiguriert', () => {
  assert.equal(datenbankKonfiguriert({}), false);
  assert.equal(datenbankKonfiguriert({ SQL_SERVER: ' ', SQL_DATABASE: 'db' }), false);
  assert.equal(datenbankKonfiguriert(basis), true);
});

test('fehlende Einstellungen ergeben 503 mit Namen, aber ohne Werte', () => {
  assert.throws(
    () => datenbankKonfiguration({ ...basis, SQL_AUTH: 'sql', SQL_USER: 'app_api' }),
    (err) => err instanceof ApiFehler && err.status === 503 && err.details.fehlendeEinstellungen.join() === 'SQL_PASSWORD',
  );
  assert.throws(() => datenbankKonfiguration({ ...basis, SQL_AUTH: 'quatsch' }), ApiFehler);
});

test('Standard ist die lokale Entra-Anmeldung', () => {
  const c = datenbankKonfiguration(basis);
  assert.equal(c.authentication.type, 'azure-active-directory-default');
  assert.equal(c.options.encrypt, true);
  assert.equal(c.options.trustServerCertificate, false);
});

test('App-Registrierung für Azure', () => {
  const c = datenbankKonfiguration({
    ...basis, SQL_AUTH: 'entra-app', SQL_CLIENT_ID: 'id', SQL_CLIENT_SECRET: 'geheim', SQL_TENANT_ID: 'tenant',
  });
  assert.equal(c.authentication.type, 'azure-active-directory-service-principal-secret');
  assert.deepEqual(c.authentication.options, { clientId: 'id', clientSecret: 'geheim', tenantId: 'tenant' });
});
