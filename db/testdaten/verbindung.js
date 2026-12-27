// Verbindung zur Datenbank. In Azure ohne Passwort über "az login".
// SQL_USER und SQL_PASSWORD gelten nur für den Wegwerf-SQL-Server auf dem eigenen Rechner oder in GitHub Actions.
import sql from 'mssql';

export function verbinde() {
  const { SQL_SERVER, SQL_DATABASE, SQL_USER, SQL_PASSWORD } = process.env;
  if (!SQL_SERVER || !SQL_DATABASE) throw new Error('SQL_SERVER und SQL_DATABASE müssen gesetzt sein, siehe README.md.');
  const lokal = SQL_SERVER === 'localhost';
  if (SQL_USER && !lokal) throw new Error('Die Anmeldung mit Passwort ist nur für localhost erlaubt.');
  return new sql.ConnectionPool({
    server: SQL_SERVER,
    database: SQL_DATABASE,
    ...(lokal
      ? { user: SQL_USER, password: SQL_PASSWORD }
      : { authentication: { type: 'azure-active-directory-default', options: {} } }),
    options: { encrypt: true, trustServerCertificate: lokal },
    // Die Datenbank pausiert nach 15 Minuten. Das Aufwachen dauert bis zu etwa einer Minute.
    connectionTimeout: 90_000,
    requestTimeout: 60_000,
  }).connect();
}
