// Prüft /api/wertpapiere, /api/beobachtungsliste und /api/einstellungen (MS-34).
// Die Tests mit Datenbank laufen nur mit SQL_TEST=1 (siehe api/README.md) und nie gegen Azure.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import functions from '@azure/functions';
import { mitFehlerbehandlung } from '../src/lib/fehler.js';
import { wertpapiere } from '../src/routen/wertpapiere.js';
import { listeEntfernen, listeHinzufuegen, listeLesen } from '../src/routen/beobachtungsliste.js';
import { einstellungenLesen, einstellungenSpeichern } from '../src/routen/einstellungen.js';

const { HttpRequest } = functions;
const kontext = { functionName: 'ms34', error: (...a) => console.error(...a), warn() {} };

const ENDPUNKTE = {
  'GET wertpapiere': wertpapiere,
  'GET beobachtungsliste': listeLesen,
  'POST beobachtungsliste': listeHinzufuegen,
  'DELETE beobachtungsliste': listeEntfernen,
  'GET einstellungen': einstellungenLesen,
  'PUT einstellungen': einstellungenSpeichern,
};

/** Ruft einen Endpunkt als Person auf, z. B. rufe('ms34test-a', 'DELETE', 'beobachtungsliste/3'). */
function rufe(person, method, pfad, inhalt) {
  const [name, id] = pfad.split('?')[0].split('/');
  const principal = { identityProvider: 'aad', userId: person, userDetails: person, userRoles: ['anonymous', 'authenticated'] };
  const request = new HttpRequest({
    url: `http://localhost:7071/api/${pfad}`,
    method,
    headers: person ? { 'x-ms-client-principal': Buffer.from(JSON.stringify(principal)).toString('base64') } : {},
    params: id === undefined ? {} : { wertpapier_id: id },
    body: inhalt === undefined ? undefined : { string: typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt) },
  });
  return mitFehlerbehandlung(ENDPUNKTE[`${method} ${name}`])(request, kontext);
}

function istFehler(antwort, status, code, hinweis) {
  assert.deepEqual([antwort.status, antwort.jsonBody?.code], [status, code], hinweis);
  assert.equal(typeof antwort.jsonBody.fehler, 'string');
}

test('ohne Anmeldung antworten alle Endpunkte mit 401', async () => {
  for (const name of Object.keys(ENDPUNKTE)) {
    istFehler(await rufe(null, ...name.split(' ')), 401, 'NICHT_ANGEMELDET', name);
  }
});

test('MS-34 mit Datenbank', { skip: process.env.SQL_TEST !== '1' && 'SQL_TEST=1 nicht gesetzt' }, async (t) => {
  const { mitBenutzer, ohneBenutzer, schliessePool } = await import('../src/lib/datenbank.js');
  const abfrage = async (text) => (await ohneBenutzer((a) => a().query(text))).recordset;
  const A = 'ms34test-a';
  const B = 'ms34test-b';

  const aufraeumen = async () => {
    for (const { benutzer_id: id } of await abfrage("SELECT benutzer_id FROM dbo.benutzer WHERE principal_id LIKE N'ms34test-%'")) {
      await mitBenutzer(id, (a) => a().query('DELETE FROM dbo.beobachtung; DELETE FROM dbo.einstellung;'));
    }
    await abfrage(`
      DELETE FROM dbo.benutzer WHERE principal_id LIKE N'ms34test-%';
      DELETE FROM dbo.wertpapier WHERE ticker LIKE N'ZZ%';`);
  };
  after(async () => {
    await aufraeumen();
    await schliessePool();
  });
  await aufraeumen();
  // 21 zusätzliche Wertpapiere für das Limit, dazu ein inaktives und eins mit Sonderzeichen
  await abfrage(`
    INSERT INTO dbo.wertpapier (ticker, name, typ, markt, waehrung, ist_aktiv)
    SELECT CONCAT(N'ZZ', FORMAT(value, '00')), CONCAT(N'Testwert ', value), N'Index', N'Test', 'EUR', 1 FROM GENERATE_SERIES(1, 21);
    INSERT INTO dbo.wertpapier (ticker, name, typ, markt, waehrung, ist_aktiv) VALUES
      (N'ZZAUS', N'Testwert inaktiv', N'Aktie', N'Test', 'EUR', 0), (N'ZZPROZ', N'100%_Test', N'Aktie', N'Test', 'EUR', 1);`);
  const ids = Object.fromEntries((await abfrage('SELECT ticker, wertpapier_id FROM dbo.wertpapier')).map((z) => [z.ticker, z.wertpapier_id]));

  const suche = async (parameter) => {
    const antwort = await rufe(A, 'GET', `wertpapiere?${new URLSearchParams(parameter)}`);
    assert.equal(antwort.status, 200);
    return antwort.jsonBody.map((w) => w.ticker);
  };
  const ticker = async (person) => (await rufe(person, 'GET', 'beobachtungsliste')).jsonBody.map((w) => w.ticker);
  const hinzu = (person, name) => rufe(person, 'POST', 'beobachtungsliste', { wertpapier_id: ids[name] });
  const weg = (person, name) => rufe(person, 'DELETE', `beobachtungsliste/${ids[name]}`);
  const einstellungen = async (person) => (await rufe(person, 'GET', 'einstellungen')).jsonBody;
  const speichere = (person, tage, name) => rufe(person, 'PUT', 'einstellungen',
    { standard_zeitraum_tage: tage, standard_wertpapier_id: name === null ? null : ids[name] });

  await t.test('Suche nach Ticker und Name, Filter nach Typ', async () => {
    assert.deepEqual((await rufe(A, 'GET', 'wertpapiere?suche=sap')).jsonBody, [{
      wertpapier_id: ids.SAP, ticker: 'SAP', name: 'SAP SE (US-Listing)', typ: 'Aktie', markt: 'NYSE', waehrung: 'USD',
    }]);
    assert.deepEqual(await suche({ suche: ' MICROSOFT ' }), ['MSFT']);
    assert.deepEqual(await suche({ typ: 'ETF' }), ['SPY']);
    assert.deepEqual(await suche({ suche: 'sap', typ: 'ETF' }), []);
    const alle = await suche({ suche: '', typ: '' });
    assert.ok(alle.includes('NVDA') && !alle.includes('ZZAUS'), 'nur aktive Wertpapiere');
    assert.deepEqual(alle, [...alle].sort());
    assert.deepEqual(await suche({ suche: '%_' }), ['ZZPROZ'], 'Platzhalter sind normale Zeichen');
    istFehler(await rufe(A, 'GET', 'wertpapiere?typ=Fonds'), 400, 'UNGUELTIGE_EINGABE');
    istFehler(await rufe(A, 'GET', `wertpapiere?suche=${'x'.repeat(101)}`), 400, 'UNGUELTIGE_EINGABE');
  });

  await t.test('neue Person: leere Liste und Standardwerte', async () => {
    assert.deepEqual((await rufe(A, 'GET', 'beobachtungsliste')).jsonBody, []);
    assert.deepEqual(await einstellungen(A),
      { standard_zeitraum_tage: 30, standard_wertpapier_id: null, standard_wertpapier: null, geaendert_am: null });
  });

  await t.test('hinzufügen (T-04) und doppelt hinzufügen (T-05)', async () => {
    const antwort = await hinzu(A, 'SAP');
    assert.equal(antwort.status, 201);
    const { hinzugefuegt_am: am, ...rest } = antwort.jsonBody;
    assert.ok(Math.abs(Date.now() - am) < 60_000, 'Zeitpunkt in UTC');
    assert.deepEqual(rest, { wertpapier_id: ids.SAP, ticker: 'SAP', name: 'SAP SE (US-Listing)', typ: 'Aktie', markt: 'NYSE', waehrung: 'USD' });
    assert.deepEqual((await rufe(A, 'GET', 'beobachtungsliste')).jsonBody, [antwort.jsonBody]);

    const doppelt = await hinzu(A, 'SAP');
    istFehler(doppelt, 409, 'BEREITS_VORHANDEN');
    assert.equal(doppelt.jsonBody.fehler, 'SAP steht schon auf deiner Beobachtungsliste.');
    assert.equal((await hinzu(A, 'NVDA')).status, 201);
    assert.deepEqual(await ticker(A), ['NVDA', 'SAP'], 'nach Ticker sortiert, kein Duplikat');
  });

  await t.test('ungültige Eingaben', async () => {
    for (const inhalt of [undefined, 'kein json', 'null', '[]', {}, { wertpapier_id: '3' }, { wertpapier_id: 1.5 }, { wertpapier_id: 0 }, { wertpapier_id: 2 ** 31 }]) {
      istFehler(await rufe(A, 'POST', 'beobachtungsliste', inhalt), 400, 'UNGUELTIGE_EINGABE', JSON.stringify(inhalt));
    }
    istFehler(await rufe(A, 'POST', 'beobachtungsliste', { wertpapier_id: 2 ** 31 - 1 }), 404, 'NICHT_GEFUNDEN');
    istFehler(await hinzu(A, 'ZZAUS'), 404, 'NICHT_GEFUNDEN', 'inaktives Wertpapier');
    istFehler(await rufe(A, 'DELETE', 'beobachtungsliste/abc'), 400, 'UNGUELTIGE_EINGABE');
    istFehler(await weg(A, 'TSLA'), 404, 'NICHT_GEFUNDEN');
  });

  await t.test('Einstellungen speichern (T-06)', async () => {
    assert.equal((await einstellungen(A)).standard_wertpapier, 'NVDA', 'erstes der Liste');
    const antwort = await speichere(A, 7, 'SAP');
    assert.equal(antwort.status, 200);
    assert.ok(antwort.jsonBody.geaendert_am instanceof Date);
    assert.deepEqual(antwort.jsonBody, await einstellungen(A));
    assert.deepEqual({ ...antwort.jsonBody, geaendert_am: 0 },
      { standard_zeitraum_tage: 7, standard_wertpapier_id: ids.SAP, standard_wertpapier: 'SAP', geaendert_am: 0 });

    const zweites = (await speichere(A, 90, null)).jsonBody;
    assert.deepEqual([zweites.standard_zeitraum_tage, zweites.standard_wertpapier], [90, 'NVDA'], 'null: erstes der Liste');

    istFehler(await speichere(A, 14, 'SAP'), 400, 'UNGUELTIGE_EINGABE');
    istFehler(await speichere(A, '7', 'SAP'), 400, 'UNGUELTIGE_EINGABE');
    istFehler(await speichere(A, 7, 'TSLA'), 400, 'UNGUELTIGE_EINGABE', 'nicht auf der Liste');
    istFehler(await rufe(A, 'PUT', 'einstellungen', { standard_zeitraum_tage: 7 }), 400, 'UNGUELTIGE_EINGABE', 'Feld fehlt');
    assert.equal((await einstellungen(A)).standard_zeitraum_tage, 90, 'Fehler ändern nichts');
  });

  await t.test('Standard-Wertpapier entfernen: das erste der Liste gilt, auch nach erneutem Hinzufügen', async () => {
    await speichere(A, 7, 'SAP');
    const antwort = await weg(A, 'SAP');
    assert.deepEqual([antwort.status, antwort.jsonBody], [204, undefined]);
    assert.deepEqual(await ticker(A), ['NVDA']);
    await hinzu(A, 'SAP');
    const e = await einstellungen(A);
    assert.deepEqual([e.standard_wertpapier, e.standard_zeitraum_tage], ['NVDA', 7]);
  });

  await t.test('jede Person sieht und ändert nur eigene Daten (LF-04)', async () => {
    await hinzu(B, 'TSLA');
    assert.deepEqual(await ticker(B), ['TSLA']);
    assert.deepEqual(await ticker(A), ['NVDA', 'SAP']);
    istFehler(await weg(B, 'NVDA'), 404, 'NICHT_GEFUNDEN');
    istFehler(await speichere(B, 7, 'NVDA'), 400, 'UNGUELTIGE_EINGABE');
    const e = await einstellungen(B);
    assert.deepEqual([e.standard_zeitraum_tage, e.standard_wertpapier, e.geaendert_am], [30, 'TSLA', null]);
    assert.deepEqual(await ticker(A), ['NVDA', 'SAP']);
  });

  await t.test('höchstens 20 Einträge, auch bei gleichzeitigen Anfragen', async () => {
    const tests = Array.from({ length: 21 }, (_, i) => `ZZ${String(i + 1).padStart(2, '0')}`);
    const antworten = await Promise.all(tests.map((name) => hinzu(A, name))); // 2 stehen schon auf der Liste
    const zahl = (status) => antworten.filter((a) => a.status === status).length;
    assert.deepEqual([zahl(201), zahl(409)], [18, 3]);
    antworten.filter((a) => a.status === 409).forEach((a) => istFehler(a, 409, 'LIMIT_ERREICHT'));
    assert.equal((await ticker(A)).length, 20);
    istFehler(await hinzu(A, 'SAP'), 409, 'BEREITS_VORHANDEN', 'doppelt geht vor Limit');
  });

  await t.test('gleichzeitig dasselbe Wertpapier: einmal 201, sonst 409', async () => {
    const antworten = await Promise.all(Array.from({ length: 5 }, () => hinzu(B, 'SPY')));
    assert.deepEqual(antworten.map((a) => a.status).sort(), [201, 409, 409, 409, 409]);
  });

  await t.test('gesperrtes Konto bekommt überall 403', async () => {
    await abfrage(`UPDATE dbo.benutzer SET ist_aktiv = 0 WHERE principal_id = N'${B}'`);
    for (const name of Object.keys(ENDPUNKTE)) {
      istFehler(await rufe(B, ...name.split(' ')), 403, 'KONTO_GESPERRT', name);
    }
  });
});
