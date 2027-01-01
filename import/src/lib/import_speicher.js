import { holePool, sql } from './datenbank.js';

const schlafe = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Reserviert einen API-Aufruf atomar und instanzübergreifend in Azure SQL.
 * Fehlerhafte Provider-Aufrufe bleiben als verbrauchte Quote gespeichert.
 */
export async function reserviereApiAbruf(quelle, { minutenLimit, tagesLimit = null }) {
  if (!Number.isInteger(minutenLimit) || minutenLimit < 1) {
    throw new Error('Ungültiges Minutenlimit.');
  }

  while (true) {
    const pool = await holePool();
    const tx = new sql.Transaction(pool);
    await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    let transaktionBeendet = false;

    try {
      const lock = await new sql.Request(tx)
        .input('ressource', sql.NVarChar(255), `api-kontingent:${quelle}`)
        .query(`
          DECLARE @ergebnis INT;
          EXEC @ergebnis = sys.sp_getapplock
            @Resource = @ressource,
            @LockMode = 'Exclusive',
            @LockOwner = 'Transaction',
            @LockTimeout = 60000;
          SELECT @ergebnis AS lock_ergebnis;
        `);

      if (lock.recordset[0].lock_ergebnis < 0) {
        throw new Error('SQL-Sperre für API-Kontingent konnte nicht erworben werden.');
      }

      const stats = await new sql.Request(tx)
        .input('quelle', sql.NVarChar(30), quelle)
        .query(`
          DECLARE @jetzt DATETIME2(3) = SYSUTCDATETIME();

          DELETE FROM dbo.import_api_abruf
           WHERE quelle = @quelle
             AND abgerufen_am < DATEADD(day, -2, @jetzt);

          SELECT
            @jetzt AS jetzt,
            (SELECT COUNT_BIG(*) FROM dbo.import_api_abruf
              WHERE quelle = @quelle
                AND abgerufen_am >= DATEADD(hour, -24, @jetzt)) AS letzte_24h,
            (SELECT COUNT_BIG(*) FROM dbo.import_api_abruf
              WHERE quelle = @quelle
                AND abgerufen_am >= DATEADD(second, -60, @jetzt)) AS letzte_minute,
            (SELECT MIN(abgerufen_am) FROM dbo.import_api_abruf
              WHERE quelle = @quelle
                AND abgerufen_am >= DATEADD(second, -60, @jetzt)) AS aeltester_abruf;
        `);

      const zeile = stats.recordset[0];

      if (tagesLimit !== null && Number(zeile.letzte_24h) >= tagesLimit) {
        const err = new Error(
          `${quelle}-Tageslimit (${tagesLimit} API-Aufrufe innerhalb von 24 Stunden) erreicht.`,
        );
        err.code = 'ALPHA_VANTAGE_DAILY_LIMIT';
        await tx.commit();
        transaktionBeendet = true;
        throw err;
      }

      if (Number(zeile.letzte_minute) >= minutenLimit) {
        const warten = Math.max(
          100,
          new Date(zeile.aeltester_abruf).getTime() + 60_000 -
            new Date(zeile.jetzt).getTime() + 100,
        );
        await tx.commit();
        transaktionBeendet = true;
        await schlafe(warten);
        continue;
      }

      await new sql.Request(tx)
        .input('quelle', sql.NVarChar(30), quelle)
        .query('INSERT dbo.import_api_abruf (quelle) VALUES (@quelle)');

      await tx.commit();
      transaktionBeendet = true;
      return;
    } catch (err) {
      if (!transaktionBeendet) {
        try {
          await tx.rollback();
        } catch {
          // Die SQL-Transaktion kann bei einem Verbindungsfehler bereits beendet sein.
        }
      }
      throw err;
    }
  }
}

export async function beobachteteWertpapiere() {
  const pool = await holePool();
  const r = await pool.request().query(`
    SELECT wp.wertpapier_id, wp.ticker
      FROM dbo.import_wertpapier AS iw
      JOIN dbo.wertpapier AS wp ON wp.wertpapier_id = iw.wertpapier_id
     WHERE iw.anzahl_beobachtungen > 0
       AND wp.ist_aktiv = 1
     ORDER BY wp.ticker
  `);
  return r.recordset;
}

export async function beginneImport(typ, quelle) {
  const pool = await holePool();
  const r = await pool.request()
    .input('typ', sql.NVarChar(20), typ)
    .input('quelle', sql.NVarChar(50), quelle)
    .query(
      'INSERT dbo.import_lauf (typ, quelle) OUTPUT INSERTED.import_lauf_id VALUES (@typ, @quelle)',
    );
  return r.recordset[0].import_lauf_id;
}

export async function speichereNachricht(importLaufId, wertpapierId, nachricht) {
  const pool = await holePool();
  try {
    const result = await pool.request()
      .input('wertpapier', sql.Int, wertpapierId)
      .input('lauf', sql.Int, importLaufId)
      .input('titel', sql.NVarChar(500), nachricht.ueberschrift)
      .input('zusammenfassung', sql.NVarChar(2000), nachricht.zusammenfassung)
      .input('quelle', sql.NVarChar(100), nachricht.quelle)
      .input('quelleTyp', sql.NVarChar(10), nachricht.quelle_typ)
      .input('url', sql.NVarChar(1000), nachricht.url)
      .input('datum', sql.DateTime2, nachricht.veroeffentlicht_am)
      .input('hash', sql.Char(64), nachricht.inhalt_hash)
      .query(`
        IF NOT EXISTS (
          SELECT 1
            FROM dbo.nachricht
           WHERE wertpapier_id = @wertpapier
             AND (inhalt_hash = @hash OR (@url IS NOT NULL AND url = @url))
        )
        BEGIN
          INSERT dbo.nachricht
            (wertpapier_id, import_lauf_id, ueberschrift, zusammenfassung, quelle, quelle_typ, url, veroeffentlicht_am, inhalt_hash)
          VALUES
            (@wertpapier, @lauf, @titel, @zusammenfassung, @quelle, @quelleTyp, @url, @datum, @hash);
          SELECT CAST(1 AS BIT) gespeichert;
        END
        ELSE
          SELECT CAST(0 AS BIT) gespeichert;
      `);
    return Boolean(result.recordset[0].gespeichert);
  } catch (err) {
    // Gleichzeitige Läufe können dieselbe Nachricht anliefern. DB-Unique-Constraints
    // bleiben die letzte Instanz der Deduplizierung; ein solcher Treffer ist kein Importfehler.
    if (err.number === 2601 || err.number === 2627) return false;
    throw err;
  }
}

/**
 * Speichert den Schlusskurs für einen Wertpapier-Handelstag.
 * Ein erneuter Import aktualisiert denselben Tag statt einen Duplikatdatensatz anzulegen.
 */
export async function speichereKurs(wertpapierId, kurs) {
  const pool = await holePool();
  await pool.request()
    .input('wertpapier', sql.Int, wertpapierId)
    .input('tag', sql.Date, kurs.handelstag)
    .input('schluss', sql.Decimal(12, 4), kurs.schlusskurs)
    .input('quelle', sql.NVarChar(50), kurs.quelle)
    .query(`
      MERGE dbo.kurs AS ziel
      USING (SELECT @wertpapier AS wertpapier_id, @tag AS handelstag) AS quelle
         ON ziel.wertpapier_id = quelle.wertpapier_id
        AND ziel.handelstag = quelle.handelstag
      WHEN MATCHED THEN
        UPDATE SET
          schlusskurs = @schluss,
          quelle = @quelle,
          abgerufen_am = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (wertpapier_id, handelstag, schlusskurs, quelle)
        VALUES (@wertpapier, @tag, @schluss, @quelle);
    `);
}

export async function beendeImport(id, { gelesen, gespeichert, duplikate = 0, fehlerhaft = 0 }) {
  const pool = await holePool();
  const status = fehlerhaft === 0
    ? 'erfolgreich'
    : (gespeichert > 0 ? 'teilweise' : 'fehlerhaft');

  await pool.request()
    .input('id', sql.Int, id)
    .input('status', sql.NVarChar(20), status)
    .input('gelesen', sql.Int, gelesen)
    .input('gespeichert', sql.Int, gespeichert)
    .input('duplikate', sql.Int, duplikate)
    .input('fehler', sql.Int, fehlerhaft)
    .query(`
      UPDATE dbo.import_lauf
         SET ende = SYSUTCDATETIME(),
             status = @status,
             gelesen = @gelesen,
             gespeichert = @gespeichert,
             duplikate = @duplikate,
             fehlerhaft = @fehler
       WHERE import_lauf_id = @id
    `);
}
