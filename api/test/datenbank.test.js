// Prüft mitBenutzer() gegen einen echten SQL Server mit den Skripten aus db/ (Row-Level Security).
// Läuft nur, wenn SQL_TEST=1 gesetzt ist, z. B. mit dem lokalen Docker-Server aus api/README.md.
// Gegen Azure nie ausführen: Der Test legt Benutzer an und löscht sie wieder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

const aktiv = process.env.SQL_TEST === '1';

test('Row-Level Security über mitBenutzer()', { skip: !aktiv && 'SQL_TEST=1 nicht gesetzt' }, async (t) => {
  const { mitBenutzer, anfrageOhneBenutzer, schliessePool, sql } = await import('../src/lib/datenbank.js');
  after(schliessePool);

  const r = await (await anfrageOhneBenutzer()).query(`
    DELETE FROM dbo.beobachtung WHERE benutzer_id IN (SELECT benutzer_id FROM dbo.benutzer WHERE principal_id LIKE N'apitest-%');
    DELETE FROM dbo.benutzer WHERE principal_id LIKE N'apitest-%';
    INSERT INTO dbo.benutzer (principal_id, anzeigename) VALUES (N'apitest-a', N'A'), (N'apitest-b', N'B');
    SELECT benutzer_id, principal_id FROM dbo.benutzer WHERE principal_id LIKE N'apitest-%' ORDER BY principal_id;`);
  const [a, b] = r.recordset.map((z) => z.benutzer_id);
  const wp = (await (await anfrageOhneBenutzer()).query('SELECT TOP 2 wertpapier_id FROM dbo.wertpapier ORDER BY wertpapier_id')).recordset;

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
    const zeilen = (await (await anfrageOhneBenutzer()).query('SELECT * FROM dbo.beobachtung')).recordset;
    assert.equal(zeilen.length, 0);
  });

  await t.test('für eine andere Person schreiben ist gesperrt', async () => {
    await assert.rejects(
      mitBenutzer(a, (anfrage) => anfrage().input('b', sql.Int, b).input('w', sql.Int, wp[0].wertpapier_id)
        .query('INSERT INTO dbo.beobachtung (benutzer_id, wertpapier_id) VALUES (@b, @w)')),
    );
  });

  await (await anfrageOhneBenutzer()).query(`
    EXEC sp_set_session_context @key = N'benutzer_id', @value = ${a};
    DELETE FROM dbo.beobachtung;
    EXEC sp_set_session_context @key = N'benutzer_id', @value = ${b};
    DELETE FROM dbo.beobachtung;
    DELETE FROM dbo.benutzer WHERE principal_id LIKE N'apitest-%';`);
});
