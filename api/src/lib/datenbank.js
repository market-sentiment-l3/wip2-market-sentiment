// Verbindung zur Azure-SQL-Datenbank.
//
// Row-Level Security (siehe db/002_rls.sql): Vor jeder Abfrage auf beobachtung, einstellung und auswertung
// muss auf derselben Verbindung die ID der angemeldeten Person gesetzt sein. Dafür gibt es mitBenutzer().
import sql from 'mssql';
import { ApiFehler } from './fehler.js';
import { datenbankKonfiguration } from './einstellungen.js';

// Verbindungen werden in einem Pool wiederverwendet. Die Benutzer-ID wird schreibgeschützt gesetzt
// (@read_only = 1) und bliebe sonst auf der Verbindung stehen: Die nächste Anfrage einer anderen Person
// bekäme dann einen Fehler. Deshalb wird jede Verbindung beim Herausgeben aus dem Pool zurückgesetzt
// (sp_reset_connection, dasselbe macht ADO.NET). Das löscht auch den Session Context.
class ZuruecksetzenderPool extends sql.ConnectionPool {
  _poolValidate(verbindung) {
    if (!verbindung || verbindung.closed || verbindung.hasError) return false;
    return new Promise((resolve) => verbindung.reset((err) => resolve(!err)));
  }
}

let poolVersprechen;

/** Liefert den gemeinsamen Verbindungspool und baut ihn beim ersten Aufruf auf. */
export function holePool() {
  if (!poolVersprechen) {
    const config = datenbankKonfiguration();
    poolVersprechen = new ZuruecksetzenderPool(config).connect().catch((err) => {
      poolVersprechen = undefined; // nächster Aufruf versucht es neu
      throw new ApiFehler(503, 'DATENBANK_NICHT_ERREICHBAR', 'Die Datenbank ist gerade nicht erreichbar. Bitte in einer Minute erneut versuchen.', undefined, err);
    });
  }
  return poolVersprechen;
}

/** Schließt den Pool (für Tests). */
export async function schliessePool() {
  if (poolVersprechen) {
    const pool = await poolVersprechen.catch(() => undefined);
    poolVersprechen = undefined;
    await pool?.close();
  }
}

/**
 * Führt Abfragen im Namen einer angemeldeten Person aus.
 * Alles läuft in einer Transaktion auf einer Verbindung, auf der vorher die Benutzer-ID gesetzt wurde.
 *
 *   const liste = await mitBenutzer(benutzerId, async (anfrage) => {
 *     const r = await anfrage().query('SELECT wertpapier_id FROM dbo.beobachtung');
 *     return r.recordset;
 *   });
 */
export async function mitBenutzer(benutzerId, arbeit) {
  if (!Number.isInteger(benutzerId) || benutzerId <= 0) {
    throw new Error('mitBenutzer braucht eine gültige benutzer_id');
  }
  const pool = await holePool();
  const transaktion = new sql.Transaction(pool);
  await transaktion.begin();
  try {
    await new sql.Request(transaktion)
      .input('id', sql.Int, benutzerId)
      .query("EXEC sp_set_session_context @key = N'benutzer_id', @value = @id, @read_only = 1;");
    const ergebnis = await arbeit(() => new sql.Request(transaktion));
    await transaktion.commit();
    return ergebnis;
  } catch (err) {
    await transaktion.rollback().catch(() => {});
    throw err;
  }
}

/** Abfrage ohne angemeldete Person, z. B. Tabelle benutzer beim Login oder Wertpapiere. */
export async function anfrageOhneBenutzer() {
  const pool = await holePool();
  return pool.request();
}

/** Prüft mit SELECT 1, ob die Datenbank antwortet. Weckt eine pausierte Datenbank auf. */
export async function datenbankErreichbar() {
  const anfrage = await anfrageOhneBenutzer();
  await anfrage.query('SELECT 1 AS ok');
  return true;
}

export { sql };
