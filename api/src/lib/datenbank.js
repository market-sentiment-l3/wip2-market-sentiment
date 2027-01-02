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

// SQL-Fehlernummern, bei denen die Datenbank gerade nicht verfügbar ist (pausiert, startet, überlastet).
// Quelle: Microsoft, "Troubleshoot transient connection errors in SQL Database"
const VORUEBERGEHEND = new Set([4060, 40197, 40501, 40613, 49918, 49919, 49920, 10928, 10929, 233, 64]);
// Fehlercodes, wenn die Verbindung während einer Abfrage abbricht.
const ABBRUCHCODES = new Set(['ESOCKET', 'ECONNCLOSED', 'ENOTOPEN', 'ECONNRESET']);

/** true, wenn der Fehler bedeutet, dass die Datenbank (gerade) nicht erreichbar ist. */
export function istVerbindungsfehler(err) {
  if (!err || err instanceof ApiFehler) return false;
  if (err.name === 'ConnectionError') return true; // Verbindungsaufbau oder Anmeldung fehlgeschlagen
  if (ABBRUCHCODES.has(err.code)) return true;
  // Der Pool (Paket tarn) konnte in der Wartezeit keine Verbindung herausgeben. Der Fehler hat weder name noch code.
  if (err.constructor?.name === 'TimeoutError') return true;
  const nummern = [err.number, err.originalError?.number, ...(err.precedingErrors ?? []).map((e) => e.number)];
  return nummern.some((n) => VORUEBERGEHEND.has(n));
}

function datenbankNichtErreichbar(ursache) {
  return new ApiFehler(503, 'DATENBANK_NICHT_ERREICHBAR', 'Die Datenbank startet gerade. Bitte in einer Minute erneut versuchen.', ursache);
}

/** Macht aus Verbindungsfehlern einen ApiFehler 503. Andere Fehler bleiben, wie sie sind (→ 500). */
function uebersetze(err) {
  return istVerbindungsfehler(err) ? datenbankNichtErreichbar(err) : err;
}

/** Liefert den gemeinsamen Verbindungspool und baut ihn beim ersten Aufruf auf. */
export function holePool() {
  if (!poolVersprechen) {
    const config = datenbankKonfiguration();
    poolVersprechen = new ZuruecksetzenderPool(config).connect().catch((err) => {
      poolVersprechen = undefined; // nächster Aufruf versucht es neu
      throw datenbankNichtErreichbar(err);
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
  try {
    await transaktion.begin();
  } catch (err) {
    throw uebersetze(err);
  }
  try {
    await new sql.Request(transaktion)
      .input('id', sql.Int, benutzerId)
      .query("EXEC sp_set_session_context @key = N'benutzer_id', @value = @id, @read_only = 1;");
    const ergebnis = await arbeit(() => new sql.Request(transaktion));
    await transaktion.commit();
    return ergebnis;
  } catch (err) {
    await transaktion.rollback().catch(() => {});
    throw uebersetze(err);
  }
}

/**
 * Innerhalb von mitBenutzer(): Schreibende Anfragen derselben Person laufen nacheinander, bis die Transaktion endet.
 * Nötig, wenn erst geprüft und dann geschrieben wird (z. B. Limit von 20 Einträgen). Andere Personen warten nicht.
 */
export async function sperreBenutzer(anfrage, benutzerId) {
  await anfrage().input('id', sql.Int, benutzerId)
    .query('SELECT benutzer_id FROM dbo.benutzer WITH (UPDLOCK, HOLDLOCK) WHERE benutzer_id = @id');
}

/**
 * Abfragen ohne angemeldete Person, z. B. Tabelle benutzer beim Login oder Wertpapiere.
 *
 *   const liste = await ohneBenutzer(async (anfrage) => (await anfrage().query('SELECT ...')).recordset);
 */
export async function ohneBenutzer(arbeit) {
  const pool = await holePool();
  try {
    return await arbeit(() => pool.request());
  } catch (err) {
    throw uebersetze(err);
  }
}

/** Prüft mit SELECT 1, ob die Datenbank antwortet. Weckt eine pausierte Datenbank auf. */
export async function datenbankErreichbar() {
  await ohneBenutzer((anfrage) => anfrage().query('SELECT 1 AS ok'));
  return true;
}

export { sql };
