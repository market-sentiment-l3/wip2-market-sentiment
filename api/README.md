# API

Azure Functions (JavaScript, Node.js 22, Programmiermodell v4). In Azure laufen sie als verwaltete API der Static Web
App `stapp-marketsentiment` und sind unter `/api/...` derselben Adresse wie das Frontend erreichbar. Ticket MS-32.

## Endpunkte

| Methode und Pfad | Inhalt |
|---|---|
| `GET /api/health` | `{ "status": "ok", "zeit": "…", "datenbank": "konfiguriert" }`. Fragt die Datenbank nicht an. |
| `GET /api/health?pruefen=datenbank` | Zusätzlich `SELECT 1`. Weckt eine pausierte Datenbank auf, deshalb nur bei Bedarf. |
| `GET /api/me` | Eigenes Profil (LF-01): `benutzer_id`, `anzeigename`, `rolle`, `erstellt_am`, `letzter_login_am`. Legt den Benutzer beim ersten Aufruf an. Gesperrtes Konto: 403 `KONTO_GESPERRT`. |
| `GET /api/wertpapiere?suche=&typ=` | Aktive Wertpapiere nach Ticker oder Name suchen, Filter nach Typ (LF-02) |
| `GET`, `POST /api/beobachtungsliste`, `DELETE /api/beobachtungsliste/{wertpapier_id}` | Eigene Beobachtungsliste, höchstens 20 Einträge (LF-02) |
| `GET`, `PUT /api/einstellungen` | Standard-Zeitraum und Standard-Wertpapier (LF-03) |
| `GET /api/sentiment?wertpapier=&von=&bis=` | Score, Verteilung, Trend und Verlauf für das Dashboard (LF-13 bis LF-16) |
| `GET /api/nachrichten?wertpapier=&von=&bis=&klasse=&seite=`, `GET /api/nachrichten/{id}` | Bewertete Nachrichten, 25 je Seite, und Detail mit Rechenweg (LF-12) |
| `GET`, `POST /api/auswertungen`, `GET`, `DELETE /api/auswertungen/{id}`, `GET /api/auswertungen/vergleich?ids=` | Eigene Auswertungen, höchstens 50 (LF-18) |
| `GET /api/methodik` | Datenquellen und Analyseweg (LF-14, LF-26): Quellen mit letztem Import, Verfahren und Version, Schwellen, Skala, Gewichtung, Kalibrierung, Lexikongröße. Ohne Datenbank sind letzter Import und Lexikongröße `null`. |

## Zugriff nur nach Anmeldung

In Azure ist `/api/*` nur für angemeldete Personen erreichbar, sonst leitet die Static Web App auf `/login` um, bevor die API
gestartet wird. Das gilt auch für `/api/health?pruefen=datenbank`, so kann niemand von außen die Datenbank aufwecken. Die
Regel steht in `frontend/public/staticwebapp.config.json` (MS-33). Zum Testen in Azure zuerst `/.auth/login/aad` öffnen und
sich anmelden, dann den Endpunkt im selben Browser aufrufen. Lokal mit `npm start` gilt die Sperre nicht.

Persönliche Endpunkte holen die ID der angemeldeten Person mit `holeBenutzerId(request)` aus `src/lib/benutzer.js`. Die
Funktion wirft 401 ohne Anmeldung und 403 bei gesperrtem Konto.

Angemeldet ist jede Person mit einem Microsoft-Konto, nicht nur das Projektteam. Die Anmeldung über GitHub ist gesperrt.

## Fehlerformat

Alle Endpunkte antworten bei Fehlern gleich (Pflichtenheft v0.4, Kap. 8). Der HTTP-Status steht im Status der Antwort:

```json
{ "fehler": "Die Datenbank startet gerade. Bitte in einer Minute erneut versuchen.", "code": "DATENBANK_NICHT_ERREICHBAR" }
```

- `fehler`: deutscher Text, der so angezeigt werden kann
- `code`: fester Wert in Großbuchstaben, darauf kann das Frontend reagieren
- Status laut Pflichtenheft: 400, 401, 403, 404, 409 oder 503 (Datenbank startet). Unerwartete Fehler werden zu
  `500 SERVERFEHLER`, die technische Ursache steht dann nur im Protokoll.

Endpunkte werfen dafür `new ApiFehler(status, code, text)` (siehe `src/lib/fehler.js`).

**Für die Import-Tickets:** `/api/methodik` sucht den letzten Import über `import_lauf.quelle`. Die Importe müssen
dort genau `Finnhub`, `RSS` bzw. `Alpha Vantage` eintragen (siehe `QUELLEN` in `src/routen/methodik.js`). Die
Bewertung soll `VERFAHREN_VERSION` aus derselben Datei als `verfahren_version` speichern.

## Lokal starten

Voraussetzung: Node.js 22 und die [Azure Functions Core Tools 4](https://learn.microsoft.com/azure/azure-functions/functions-run-local)
(`npm install -g azure-functions-core-tools@4`).

```bash
cd api
npm install
cp local.settings.example.json local.settings.json   # Windows: copy
npm start
```

Danach antwortet <http://localhost:7071/api/health>. Läuft gleichzeitig das Frontend (`cd frontend && npm run dev`),
leitet Vite alle Anfragen an `/api` dorthin weiter.

Alle Felder und Fehler stehen in [docs/api.md](../docs/api.md).

Tests: `npm test`. Der Datenbanktest läuft nur mit `SQL_TEST=1` (siehe unten).

## Datenbankverbindung

Zugangsdaten stehen nie im Code. Die API liest sie aus Einstellungen:

- **lokal** aus `api/local.settings.json` (steht in `.gitignore`)
- **in Azure** aus den Umgebungsvariablen der Static Web App (Portal → `stapp-marketsentiment` → Einstellungen →
  Umgebungsvariablen)

| Einstellung | Bedeutung |
|---|---|
| `SQL_SERVER` | `sql-marketsentiment-l3.database.windows.net` |
| `SQL_DATABASE` | `sqldb-marketsentiment` |
| `SQL_AUTH` | `entra-lokal` (Standard, eigenes Konto über `az login`), `entra-app` oder `sql` |
| `SQL_CLIENT_ID`, `SQL_CLIENT_SECRET`, `SQL_TENANT_ID` | nur bei `entra-app`: App-Registrierung in Entra ID |
| `SQL_USER`, `SQL_PASSWORD` | nur bei `sql`: Datenbanknutzer mit Passwort |

**Warum kein Key Vault?** Die verwaltete API einer Static Web App kann laut Microsoft weder eine Managed Identity
noch Key-Vault-Verweise nutzen ([Vergleich](https://learn.microsoft.com/azure/static-web-apps/apis-functions)). Die
Umgebungsvariablen der Static Web App sind verschlüsselt gespeichert und nur im Portal sichtbar. Für `entra-app`
legt der Technical Lead eine App-Registrierung an und gibt ihr in der Datenbank Rechte
(`CREATE USER [name] FROM EXTERNAL PROVIDER`). Das funktioniert auch mit der reinen Entra-Anmeldung am SQL Server.

### Row-Level Security

Für `beobachtung`, `einstellung` und `auswertung` immer `mitBenutzer()` verwenden:

```js
import { mitBenutzer, sql } from '../lib/datenbank.js';

const liste = await mitBenutzer(benutzerId, async (anfrage) => {
  const r = await anfrage().query('SELECT wertpapier_id FROM dbo.beobachtung');
  return r.recordset;
});
```

`mitBenutzer()` öffnet eine Transaktion, setzt darin die Benutzer-ID per `sp_set_session_context` (schreibgeschützt)
und führt dann die Abfragen auf derselben Verbindung aus. Jede Verbindung wird beim Herausgeben aus dem Pool
zurückgesetzt. Ohne das bliebe die schreibgeschützte ID auf der Verbindung stehen, und die nächste Person bekäme den
Fehler „The key has been set as read_only for this session“.

Wer erst prüft und dann schreibt (z. B. ein Limit), ruft vorher `sperreBenutzer(anfrage, benutzerId)` auf. Dann laufen
solche Anfragen derselben Person nacheinander.

Für weitere Endpunkte mit Wertpapier und Zeitraum: `leseAuswahl(request)` aus `src/lib/eingabe.js` prüft `wertpapier`, `von`
und `bis`, `holeWertpapier(anfrage, ticker)` aus `src/lib/wertpapier.js` sucht die ID. `berechneSentiment()` aus
`src/lib/sentiment.js` liefert den Score für einen Zeitraum, damit Dashboard und Rangliste denselben Wert zeigen.

Tabellen ohne Schutz (z. B. `benutzer`, `wertpapier`) gehen über `ohneBenutzer()`, genauso aufgebaut.

Ist die Datenbank pausiert oder bricht die Verbindung ab, melden `mitBenutzer()` und `ohneBenutzer()` das als
`503 DATENBANK_NICHT_ERREICHBAR`, auch wenn der Pool schon besteht. Andere Datenbankfehler werden zu 500.

Azure Static Web Apps beendet jeden API-Aufruf nach 45 Sekunden mit einem eigenen 500. Die Wartezeiten in
`src/lib/einstellungen.js` bleiben deshalb zusammen darunter. Das Warten auf die startende Datenbank übernimmt das Frontend.

### Datenbanktest lokal

Mit Docker und den Skripten aus `db/`:

```bash
docker run -d --name sql -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='Lokal_Test_123' -p 1433:1433 mcr.microsoft.com/mssql/server:2022-latest
# Datenbank apitest anlegen und db/001…003 ausführen, siehe .github/workflows/api-test.yml
SQL_TEST=1 SQL_SERVER=localhost SQL_DATABASE=apitest SQL_AUTH=sql SQL_USER=sa SQL_PASSWORD='Lokal_Test_123' \
  SQL_TRUST_SERVER_CERTIFICATE=true npm test
```

Den Datenbanktest nie gegen Azure laufen lassen, er legt Testbenutzer an und löscht sie wieder.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/functions` | Registrierung der Endpunkte (Pfad, Methode) |
| `src/routen` | Logik der Endpunkte, ohne Azure-Laufzeit testbar |
| `src/lib` | Fehlerformat, Einstellungen, Datenbank |
| `test` | Tests mit `node --test` |
