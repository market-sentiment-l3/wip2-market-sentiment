# Importe

Azure Functions (JavaScript, Node.js 22, Programmiermodell v4) für Nachrichten, Kurse und Bewertung. In Azure laufen sie
in der Function App `func-ms-import`. Bisher gibt es nur das Grundgerüst (MS-81), die Importe folgen mit MS-36 bis MS-39.

| Ordner | Inhalt |
|---|---|
| `src/functions` | eine Datei je Function, z. B. später `import_nachrichten.js` und `import_kurse.js` |
| `src/lib/datenbank.js` | Datenbankverbindung ohne Passwort: `const pool = await holePool()` |
| `src/lib/schluessel.js` | API-Schlüssel lesen: `schluessel('FINNHUB_API_KEY')` |
| `test` | Tests mit `node --test` |

## API-Schlüssel ablegen

Schlüssel gehören **nie** ins Repository, in Jira oder in einen Chat, sondern nur in den Key Vault `kv-marketsentiment-l3`:

| Datenquelle | Name im Key Vault | Einstellung im Code |
|---|---|---|
| Finnhub | `finnhub-api-key` | `FINNHUB_API_KEY` |
| Alpha Vantage | `alphavantage-api-key` | `ALPHAVANTAGE_API_KEY` |

Azure-Portal → `kv-marketsentiment-l3` → Geheimnisse → Generieren/Importieren. Danach `func-ms-import` neu starten, damit
der Schlüssel sofort gilt. Wer keinen Zugriff auf den Key Vault hat, meldet sich beim Technical Lead.

## Rechte in der Datenbank

Die Function App gehört zur Rolle `rolle_import` (`db/004_rolle_import.sql`). Sie darf Wertpapiere und Lexikon lesen sowie
Nachrichten, Bewertungen, Kurse, Scores und das Importprotokoll lesen und schreiben. Löschen und Benutzerdaten sind
gesperrt. Welche Wertpapiere importiert werden, steht in `wertpapier.ist_aktiv`.

## Lokal starten

Voraussetzung: Node.js 22, die [Azure Functions Core Tools 4](https://learn.microsoft.com/azure/azure-functions/functions-run-local)
und für Timer-Functions [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite).

```bash
cd import
npm install
cp local.settings.example.json local.settings.json   # Windows: copy
npm start
```

## Deployment

Nach jedem Merge in `main` mit Änderungen unter `import/` veröffentlicht `.github/workflows/import-deploy.yml` den Code.
Bei Pull Requests laufen nur die Tests.

## Verbindung prüfen

`GET /api/verbindung_pruefen` zeigt, ob Datenbank und Schlüssel erreichbar sind. Der Aufruf braucht den Hauptschlüssel der
Function App (Portal → `func-ms-import` → App-Schlüssel → `_master`) im Header `x-functions-key`.
