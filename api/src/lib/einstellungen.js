// Liest die Datenbank-Einstellungen aus den Umgebungsvariablen.
//
// Lokal kommen sie aus api/local.settings.json (nicht im Repository), in Azure aus den
// Umgebungsvariablen der Static Web App. Im Code stehen keine Zugangsdaten.
import { ApiFehler } from './fehler.js';

// Anmeldearten an Azure SQL
//   entra-lokal: eigenes Konto über "az login" (nur lokal, für Entwicklung)
//   entra-app:   App-Registrierung in Entra ID mit Client-ID und Geheimnis (für Azure)
//   sql:         Datenbanknutzer mit Passwort
const PFLICHTFELDER = {
  'entra-lokal': [],
  'entra-app': ['SQL_CLIENT_ID', 'SQL_CLIENT_SECRET', 'SQL_TENANT_ID'],
  sql: ['SQL_USER', 'SQL_PASSWORD'],
};

function wert(env, name) {
  const v = env[name];
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
}

/** true, wenn Server und Datenbank eingetragen sind. Sagt nichts darüber, ob die Verbindung klappt. */
export function datenbankKonfiguriert(env = process.env) {
  return Boolean(wert(env, 'SQL_SERVER') && wert(env, 'SQL_DATABASE'));
}

/** Baut die Konfiguration für das Paket mssql. Fehlt etwas, gibt es einen ApiFehler 503. */
export function datenbankKonfiguration(env = process.env) {
  const art = wert(env, 'SQL_AUTH') ?? 'entra-lokal';
  const pflicht = PFLICHTFELDER[art];
  if (!pflicht) {
    throw new ApiFehler(503, 'DATENBANK_NICHT_KONFIGURIERT', 'Die Datenbankverbindung ist nicht eingerichtet.',
      new Error(`SQL_AUTH "${art}" ist unbekannt. Erlaubt: ${Object.keys(PFLICHTFELDER).join(', ')}.`));
  }
  const fehlend = ['SQL_SERVER', 'SQL_DATABASE', ...pflicht].filter((n) => !wert(env, n));
  if (fehlend.length > 0) {
    throw new ApiFehler(503, 'DATENBANK_NICHT_KONFIGURIERT', 'Die Datenbankverbindung ist nicht eingerichtet.',
      new Error(`Es fehlen die Einstellungen ${fehlend.join(', ')}.`));
  }

  const authentication = {
    'entra-lokal': { type: 'azure-active-directory-default', options: {} },
    'entra-app': {
      type: 'azure-active-directory-service-principal-secret',
      options: {
        clientId: wert(env, 'SQL_CLIENT_ID'),
        clientSecret: wert(env, 'SQL_CLIENT_SECRET'),
        tenantId: wert(env, 'SQL_TENANT_ID'),
      },
    },
    sql: {
      type: 'default',
      options: { userName: wert(env, 'SQL_USER'), password: wert(env, 'SQL_PASSWORD') },
    },
  }[art];

  return {
    server: wert(env, 'SQL_SERVER'),
    port: Number(wert(env, 'SQL_PORT') ?? 1433),
    database: wert(env, 'SQL_DATABASE'),
    authentication,
    options: {
      encrypt: true,
      // Meldet Azure „Datenbank pausiert“ (40613), sofort 503 liefern. Den neuen Versuch macht das Frontend.
      maxRetriesOnTransientErrors: 0,
      // Nur für den lokalen Test-SQL-Server in Docker, der ein selbst signiertes Zertifikat hat
      trustServerCertificate: wert(env, 'SQL_TRUST_SERVER_CERTIFICATE') === 'true',
    },
    // Die Datenbank pausiert nach 15 Minuten ohne Verbindung. Das Aufwachen dauert bis zu etwa einer Minute.
    // So lange darf die API nicht warten: Azure Static Web Apps bricht jeden Aufruf nach 45 Sekunden mit einem
    // eigenen 500 ab, und das Frontend erkennt den Start der Datenbank nicht (MS-86). Deshalb müssen Verbindung
    // aufbauen, Verbindung aus dem Pool holen und eine Abfrage zusammen unter 45 Sekunden bleiben.
    connectionTimeout: 10_000,
    requestTimeout: 20_000,
    pool: { max: 5, min: 0, idleTimeoutMillis: 30_000, acquireTimeoutMillis: 12_000 },
  };
}
