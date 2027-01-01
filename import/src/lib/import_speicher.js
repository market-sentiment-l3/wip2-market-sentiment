import { holePool, sql } from './datenbank.js';

export async function aktiveWertpapiere() {
  const pool = await holePool();
  const r = await pool.request().query('SELECT wertpapier_id, ticker FROM dbo.wertpapier WHERE ist_aktiv = 1 ORDER BY ticker');
  return r.recordset;
}

export async function beginneImport(typ, quelle) {
  const pool = await holePool();
  const r = await pool.request().input('typ', sql.NVarChar(20), typ).input('quelle', sql.NVarChar(50), quelle)
    .query(`INSERT dbo.import_lauf (typ, quelle) OUTPUT INSERTED.import_lauf_id VALUES (@typ, @quelle)`);
  return r.recordset[0].import_lauf_id;
}

export async function speichereNachricht(pool, importLaufId, wertpapierId, n) {
  const result = await pool.request()
    .input('wertpapier', sql.Int, wertpapierId)
    .input('lauf', sql.Int, importLaufId)
    .input('titel', sql.NVarChar(500), n.ueberschrift)
    .input('zusammenfassung', sql.NVarChar(2000), n.zusammenfassung)
    .input('quelle', sql.NVarChar(100), n.quelle)
    .input('quelleTyp', sql.NVarChar(10), n.quelle_typ)
    .input('url', sql.NVarChar(1000), n.url)
    .input('datum', sql.DateTime2, n.veroeffentlicht_am)
    .input('hash', sql.Char(64), n.inhalt_hash.padEnd(64, '0').slice(0, 64))
    .query(`
      IF NOT EXISTS (SELECT 1 FROM dbo.nachricht WHERE wertpapier_id=@wertpapier AND
        (inhalt_hash=@hash OR (@url IS NOT NULL AND url=@url)))
      BEGIN
        INSERT dbo.nachricht (wertpapier_id, import_lauf_id, ueberschrift, zusammenfassung, quelle, quelle_typ, url, veroeffentlicht_am, inhalt_hash)
        VALUES (@wertpapier, @lauf, @titel, @zusammenfassung, @quelle, @quelleTyp, @url, @datum, @hash);
        SELECT CAST(1 AS BIT) gespeichert;
      END ELSE SELECT CAST(0 AS BIT) gespeichert;
    `);
  return Boolean(result.recordset[0].gespeichert);
}

export async function speichereKurs(pool, wertpapierId, importLaufId, kurs) {
  const result = await pool.request()
    .input('wertpapier', sql.Int, wertpapierId).input('tag', sql.Date, kurs.handelstag)
    .input('schluss', sql.Decimal(12,4), kurs.schlusskurs).input('quelle', sql.NVarChar(50), kurs.quelle)
    .query(`
      MERGE dbo.kurs AS ziel USING (SELECT @wertpapier wertpapier_id, @tag handelstag) AS quelle
        ON ziel.wertpapier_id=quelle.wertpapier_id AND ziel.handelstag=quelle.handelstag
      WHEN MATCHED THEN UPDATE SET schlusskurs=@schluss, quelle=@quelle, abgerufen_am=SYSUTCDATETIME()
      WHEN NOT MATCHED THEN INSERT (wertpapier_id, handelstag, schlusskurs, quelle)
        VALUES (@wertpapier, @tag, @schluss, @quelle);
      SELECT CAST(1 AS BIT) gespeichert;
    `);
  return Boolean(result.recordset[0].gespeichert);
}

export async function beendeImport(id, { gelesen, gespeichert, duplikate = 0, fehlerhaft = 0 }) {
  const pool = await holePool();
  const status = fehlerhaft === 0 ? 'erfolgreich' : (gespeichert > 0 ? 'teilweise' : 'fehlerhaft');
  await pool.request().input('id', sql.Int, id).input('status', sql.NVarChar(20), status)
    .input('gelesen', sql.Int, gelesen).input('gespeichert', sql.Int, gespeichert)
    .input('duplikate', sql.Int, duplikate).input('fehler', sql.Int, fehlerhaft)
    .query(`UPDATE dbo.import_lauf SET ende=SYSUTCDATETIME(), status=@status, gelesen=@gelesen,
      gespeichert=@gespeichert, duplikate=@duplikate, fehlerhaft=@fehler WHERE import_lauf_id=@id`);
}

export async function mitTransaktion(arbeit) {
  const pool = await holePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const ergebnis = await arbeit(transaction);
    await transaction.commit();
    return ergebnis;
  } catch (err) {
    await transaction.rollback();
    throw err;
  }
}
