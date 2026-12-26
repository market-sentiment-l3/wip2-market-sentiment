import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import functions from '@azure/functions';
import { mitFehlerbehandlung } from '../src/lib/fehler.js';
import { leseAnmeldung } from '../src/lib/anmeldung.js';
import { me } from '../src/routen/me.js';

const { HttpRequest } = functions;
const kontext = { functionName: 'me', error() {}, warn() {} };
const person = (userId, mehr = {}) => ({
  identityProvider: 'aad', userId, userDetails: `${userId}@example.org`, userRoles: ['anonymous', 'authenticated'], ...mehr,
});
const kodiert = (principal) => Buffer.from(JSON.stringify(principal)).toString('base64');
const anfrage = (header) => new HttpRequest({
  url: 'http://localhost:7071/api/me', method: 'GET', headers: header ? { 'x-ms-client-principal': header } : {},
});
const aufrufen = (header) => mitFehlerbehandlung(me)(anfrage(header), kontext);

test('Anmeldung wird aus dem Header gelesen, auch mit Umlauten', () => {
  const a = leseAnmeldung(anfrage(kodiert(person('u1', { userDetails: 'jörg@example.org' }))));
  assert.deepEqual(a, { principalId: 'u1', anzeigename: 'jörg@example.org', anbieter: 'aad' });
  assert.equal(leseAnmeldung(anfrage(kodiert(person('u1', { userDetails: 'x'.repeat(150) })))).anzeigename.length, 100);
});

test('ohne gültige Anmeldung antwortet /api/me mit 401 im Fehlerformat', async () => {
  const ungueltig = {
    'kein Header': undefined,
    'kein JSON': 'abc',
    'JSON null': kodiert(null),
    'keine userId': kodiert(person('')),
    'nur anonym': kodiert(person('u1', { userRoles: ['anonymous'] })),
  };
  for (const [fall, header] of Object.entries(ungueltig)) {
    const antwort = await aufrufen(header);
    assert.equal(antwort.status, 401, fall);
    assert.equal(antwort.jsonBody.code, 'NICHT_ANGEMELDET', fall);
  }
});

const aktiv = process.env.SQL_TEST === '1';

test('/api/me legt den Benutzer beim ersten Login an (T-02)', { skip: !aktiv && 'SQL_TEST=1 nicht gesetzt' }, async (t) => {
  const { ohneBenutzer, schliessePool } = await import('../src/lib/datenbank.js');
  const abfrage = async (text) => (await ohneBenutzer((a) => a().query(text))).recordset;
  const aufraeumen = () => abfrage("DELETE FROM dbo.benutzer WHERE principal_id LIKE N'metest-%'");
  after(async () => {
    await aufraeumen();
    await schliessePool();
  });
  await aufraeumen();
  const header = kodiert(person('metest-a'));
  let erstes;

  await t.test('erster Aufruf legt an, zweiter aktualisiert nur die letzte Anmeldung', async () => {
    const antwort = await aufrufen(header);
    assert.equal(antwort.status, 200);
    erstes = antwort.jsonBody;
    assert.deepEqual(Object.keys(erstes), ['benutzer_id', 'anzeigename', 'rolle', 'erstellt_am', 'letzter_login_am']);
    assert.equal(erstes.anzeigename, 'metest-a@example.org');
    assert.equal(erstes.rolle, 'nutzer');

    const zweites = (await aufrufen(header)).jsonBody;
    assert.equal(zweites.benutzer_id, erstes.benutzer_id);
    assert.deepEqual(zweites.erstellt_am, erstes.erstellt_am);
    assert.ok(zweites.letzter_login_am >= erstes.letzter_login_am);
  });

  await t.test('gleichzeitige erste Aufrufe legen nur eine Zeile an', async () => {
    const antworten = await Promise.all(Array.from({ length: 10 }, () => aufrufen(kodiert(person('metest-b')))));
    assert.deepEqual(antworten.map((a) => a.status), Array(10).fill(200));
    assert.equal(new Set(antworten.map((a) => a.jsonBody.benutzer_id)).size, 1);
  });

  await t.test('gesperrtes Konto bekommt 403', async () => {
    await abfrage("UPDATE dbo.benutzer SET ist_aktiv = 0 WHERE principal_id = N'metest-a'");
    const antwort = await aufrufen(header);
    assert.equal(antwort.status, 403);
    assert.equal(antwort.jsonBody.code, 'KONTO_GESPERRT');
  });
});
