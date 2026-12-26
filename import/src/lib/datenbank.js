// Verbindung der Importe zur Azure-SQL-Datenbank, ohne Passwort:
// In Azure meldet sich die Function App mit ihrer Managed Identity an, lokal gilt die Anmeldung aus "az login".
import sql from 'mssql';

let poolVersprechen;

export function holePool() {
  if (!poolVersprechen) {
    const { SQL_SERVER, SQL_DATABASE } = process.env;
    if (!SQL_SERVER || !SQL_DATABASE) throw new Error('SQL_SERVER oder SQL_DATABASE fehlt in den Einstellungen.');
    poolVersprechen = new sql.ConnectionPool({
      server: SQL_SERVER,
      database: SQL_DATABASE,
      authentication: { type: 'azure-active-directory-default', options: {} },
      options: { encrypt: true },
      // Die Datenbank pausiert nach 15 Minuten ohne Verbindung. Das Aufwachen dauert bis zu etwa einer Minute.
      connectionTimeout: 60_000,
      requestTimeout: 60_000,
      // min 0: Nach dem Import schließen sich die Verbindungen, damit die Datenbank wieder pausieren kann.
      pool: { max: 5, min: 0, idleTimeoutMillis: 30_000 },
    }).connect().catch((err) => {
      poolVersprechen = undefined; // nächster Aufruf versucht es neu
      throw err;
    });
  }
  return poolVersprechen;
}

export { sql };
