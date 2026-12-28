// Prüft mitBenutzer() gegen einen echten SQL Server mit den Skripten aus db/ (Row-Level Security).
// Läuft nur, wenn SQL_TEST=1 gesetzt ist, z. B. mit dem lokalen Docker-Server aus api/README.md.
// Gegen Azure nie ausführen: Der Test legt Benutzer an und löscht sie wieder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

const aktiv = process.env.SQL_TEST === '1';

test('Row-Level Security über mitBenutzer()', { skip: !aktiv && 'SQL_TEST=1 nicht gesetzt' }, async (t) => {
  const { mitBenutzer, ohneBenutzer, schliessePool, sql } = await import('../src/lib/datenbank.js');
  const abfrage = (text) => ohneBenutzer((anfrage) => anfrage().query(text));
  after(schliessePool);

  const r = await abfrage(`
    DELETE FROM dbo.beobachtung WHERE benutzer_id IN (SELECT benutzer_id FROM dbo.benutzer WHERE principal_id LIKE N'apitest-%');
    DELETE FROM dbo.benutzer WHERE principal_id LIKE N'apitest-%';
    INSERT INTO dbo.benutzer (principal_id, anzeigename) VALUES (N'apitest-a', N'A'), (N'apitest-b', N'B');
    SELECT benutzer_id, principal_id FROM dbo.benutzer WHERE principal_id LIKE N'apitest-%' ORDER BY principal_id;`);
  const [a, b] = r.recordset.map((z) => z.benutzer_id);
  const wp = (await abfrage('SELECT TOP 2 wertpapier_id FROM dbo.wertpapier ORDER BY wertpapier_id')).recordset;

  const eintragen = (id, wertpapierId) =>
    mitBenutzer(id, (anfrage) =>
      anfrage().input('b', sql.Int, id).input('w', sql.Int, wertpapierId)
        .query('INSERT INTO dbo.beobachtung (benutzer_id, wertpapier_id) VALUES (@b, @w)'));
  const lesen = (id) =>
    mitBenutzer(id, async (anfrage) => (await anfrage().query('SELECT benutzer_id FROM dbo.beobachtung')).recordset);

  await eintragen(a, wp[0].wertpapier_id);
  await eintragen(b, wp[1].wertpapier_id);

  await t.test('jede Person sieht nur ihre eigenen Zeilen, auch bei abwechselnden Anfragen', async () => {
    for (let i = 0; i < 5; i++) {
      assert.deepEqual((await lesen(a)).map((z) => z.benutzer_id), [a]);
      assert.deepEqual((await lesen(b)).map((z) => z.benutzer_id), [b]);
    }
  });

  await t.test('gleichzeitige Anfragen verschiedener Personen', async () => {
    const ergebnisse = await Promise.all(Array.from({ length: 20 }, (_, i) => lesen(i % 2 ? a : b)));
    ergebnisse.forEach((zeilen, i) => assert.deepEqual(zeilen.map((z) => z.benutzer_id), [i % 2 ? a : b]));
  });

  await t.test('ohne Benutzer-ID ist die Tabelle leer', async () => {
    const zeilen = (await abfrage('SELECT * FROM dbo.beobachtung')).recordset;
    assert.equal(zeilen.length, 0);
  });

  await t.test('für eine andere Person schreiben ist gesperrt', async () => {
    await assert.rejects(
      mitBenutzer(a, (anfrage) => anfrage().input('b', sql.Int, b).input('w', sql.Int, wp[0].wertpapier_id)
        .query('INSERT INTO dbo.beobachtung (benutzer_id, wertpapier_id) VALUES (@b, @w)')),
    );
  });

  await abfrage(`
    EXEC sp_set_session_context @key = N'benutzer_id', @value = ${a};
    DELETE FROM dbo.beobachtung;
    EXEC sp_set_session_context @key = N'benutzer_id', @value = ${b};
    DELETE FROM dbo.beobachtung;
    DELETE FROM dbo.benutzer WHERE principal_id LIKE N'apitest-%';`);
});

test('/api/methodik liest letzten Import und Lexikongröße', { skip: !aktiv && 'SQL_TEST=1 nicht gesetzt' }, async () => {
  const { ohneBenutzer, schliessePool } = await import('../src/lib/datenbank.js');
  const abfrage = (text) => ohneBenutzer((anfrage) => anfrage().query(text));
  const { methodik } = await import('../src/routen/methodik.js');
  after(schliessePool);

  await abfrage(`
    DELETE FROM dbo.import_lauf WHERE quelle = N'Finnhub' AND gelesen = 4242;
    DELETE FROM dbo.lexikon_eintrag WHERE herkunft = N'apitest';
    INSERT INTO dbo.import_lauf (typ, quelle, start, ende, status, gelesen) VALUES
      (N'nachrichten', N'Finnhub', '2026-12-01T07:05:00', '2026-12-01T07:06:00', N'erfolgreich', 4242),
      (N'nachrichten', N'Finnhub', '2026-12-02T07:05:00', '2026-12-02T07:06:00', N'fehlerhaft', 4242);
    INSERT INTO dbo.lexikon_eintrag (begriff, polaritaet, herkunft) VALUES (N'apitest-gut', 1, N'apitest'), (N'apitest-schlecht', -1, N'apitest');`);
  try {
    const antwort = await methodik({}, { warn: (...a) => assert.fail(String(a)) });
    const finnhub = antwort.jsonBody.quellen.find((q) => q.name === 'Finnhub');
    assert.equal(finnhub.letzter_import, '2026-12-01T07:06:00.000Z', 'fehlerhafte Läufe zählen nicht');
    assert.ok(antwort.jsonBody.lexikon.groesse >= 2);
  } finally {
    await abfrage(`
      DELETE FROM dbo.import_lauf WHERE quelle = N'Finnhub' AND gelesen = 4242;
      DELETE FROM dbo.lexikon_eintrag WHERE herkunft = N'apitest';`);
  }
});

test('Datenbank fällt nach dem Start aus: 503 statt 500, danach wieder 200', { skip: !aktiv && 'SQL_TEST=1 nicht gesetzt' }, async () => {
  const { mitBenutzer, ohneBenutzer, schliessePool, sql } = await import('../src/lib/datenbank.js');
  const { mitFehlerbehandlung, ApiFehler } = await import('../src/lib/fehler.js');
  const { health } = await import('../src/routen/health.js');
  after(schliessePool);
  const kontext = { functionName: 'test', warn() {}, error() {} };
  const pruefen = { query: new URLSearchParams('pruefen=datenbank') };
  const healthMitDb = () => mitFehlerbehandlung(health)(pruefen, kontext);

  // Zweite Verbindung als Administrator auf master, um die Testdatenbank offline zu nehmen (wie eine Pause in Azure)
  const datenbank = process.env.SQL_DATABASE;
  const admin = await new sql.ConnectionPool({
    server: process.env.SQL_SERVER, database: 'master', user: process.env.SQL_USER, password: process.env.SQL_PASSWORD,
    options: { trustServerCertificate: true },
  }).connect();
  after(() => admin.close());

  assert.equal((await healthMitDb()).status, 200, 'Pool besteht und funktioniert');
  await admin.request().query(`ALTER DATABASE [${datenbank}] SET OFFLINE WITH ROLLBACK IMMEDIATE`);
  try {
    const antwort = await healthMitDb();
    assert.equal(antwort.status, 503);
    assert.equal(antwort.jsonBody.code, 'DATENBANK_NICHT_ERREICHBAR');
    await assert.rejects(ohneBenutzer((a) => a().query('SELECT 1')), (e) => e instanceof ApiFehler && e.status === 503);
    await assert.rejects(mitBenutzer(1, (a) => a().query('SELECT 1')), (e) => e instanceof ApiFehler && e.status === 503);
  } finally {
    await admin.request().query(`ALTER DATABASE [${datenbank}] SET ONLINE`);
  }
  assert.equal((await healthMitDb()).status, 200, 'nach dem Neustart klappt es wieder');
});
