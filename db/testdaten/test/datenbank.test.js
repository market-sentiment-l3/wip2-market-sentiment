// Läuft nur mit einem Wegwerf-SQL-Server auf localhost (GitHub: db-test.yml), nie gegen Azure.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { entferne, lade } from '../testdaten.js';
import { verbinde } from '../verbindung.js';

const skip = process.env.SQL_SERVER === 'localhost' ? false : 'kein lokaler SQL Server';
const DEZEMBER = new Date('2026-12-20T12:00:00Z');
const SPAETER = new Date('2027-03-01T00:00:00Z');
let pool;
const wert = async (abfrage) => Object.values((await pool.request().query(abfrage)).recordset[0])[0];
const echte = () => wert(`SELECT (SELECT COUNT(*) FROM dbo.nachricht WHERE ist_testdaten = 0) * 100
                               + (SELECT COUNT(*) FROM dbo.kurs WHERE ist_testdaten = 0 AND schlusskurs = 512.34)`);

before(async () => {
  if (skip) return;
  pool = await verbinde();
  // Eine echte Nachricht und ein echter Kurs an einem Tag, für den es auch Testdaten gibt
  await pool.request().query(`
    INSERT INTO dbo.nachricht (wertpapier_id, ueberschrift, quelle, quelle_typ, veroeffentlicht_am, inhalt_hash)
    SELECT wertpapier_id, N'Echt', N'Reuters', N'API', '2026-12-01', REPLICATE('a', 64) FROM dbo.wertpapier WHERE ticker = N'NVDA';
    INSERT INTO dbo.kurs (wertpapier_id, handelstag, schlusskurs, quelle)
    SELECT wertpapier_id, '2026-12-01', 512.34, N'Alpha Vantage' FROM dbo.wertpapier WHERE ticker = N'NVDA';`);
});
after(() => pool?.close());

test('Laden, erneut laden, später ergänzen und entfernen', { skip }, async () => {
  const erster = await lade(pool, { jetzt: DEZEMBER });
  assert.ok(erster.nachrichten.neu > 300 && erster.kurse.neu > 250, JSON.stringify(erster));
  assert.equal(erster.nachrichten.vorhanden, 0);
  assert.equal(erster.kurse.vorhanden, 1, 'der echte Kurs bleibt stehen');
  assert.equal(await echte(), 101);

  const zweiter = await lade(pool, { jetzt: DEZEMBER });
  assert.equal(zweiter.nachrichten.neu + zweiter.kurse.neu, 0, 'zweiter Lauf fügt nichts hinzu');

  assert.equal(await wert(`SELECT COUNT(*) FROM dbo.nachricht WHERE ist_testdaten = 1 AND (quelle_typ <> N'TEST' OR ueberschrift NOT LIKE N'[[]TEST]%')`), 0);
  assert.equal(await wert(`SELECT COUNT(*) FROM dbo.nachricht WHERE veroeffentlicht_am > '2026-12-20T12:00:00'`), 0);
  assert.equal(await wert(`SELECT COUNT(DISTINCT wertpapier_id) FROM dbo.nachricht WHERE url LIKE N'%/fall-zwei-wertpapiere'`), 2);
  assert.equal(await wert(`SELECT CONVERT(CHAR(19), veroeffentlicht_am, 126) FROM dbo.nachricht WHERE url LIKE N'%/fall-t17'`), '2026-12-02T21:40:00');

  const dritter = await lade(pool, { jetzt: SPAETER });
  assert.equal(dritter.nachrichten.vorhanden, erster.nachrichten.neu);
  assert.ok(dritter.nachrichten.neu > 0 && dritter.kurse.neu > 0, 'neue Tage kommen dazu');

  await pool.request().query(`INSERT INTO dbo.bewertung (nachricht_id, verfahren, score, klasse, verfahren_version)
    SELECT TOP 1 nachricht_id, N'lexikon', 0.5, N'positiv', N'1.0' FROM dbo.nachricht WHERE ist_testdaten = 1`);
  const weg = await entferne(pool);
  assert.equal(weg.nachrichten, dritter.nachrichten.neu + dritter.nachrichten.vorhanden);
  assert.equal(await wert('SELECT COUNT(*) FROM dbo.nachricht'), 1);
  assert.equal(await wert('SELECT COUNT(*) FROM dbo.kurs'), 1);
  assert.equal(await wert('SELECT COUNT(*) FROM dbo.bewertung'), 0);
  assert.equal(await echte(), 101, 'echte Daten sind unverändert');
});
