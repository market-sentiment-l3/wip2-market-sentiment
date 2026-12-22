# Azure-Umgebung

Stand: 22.12.2026 · Tickets MS-28, MS-80, MS-81 · Grundlage: Pflichtenheft v0.3, Kap. 3

Dieses Dokument nennt nur Namen und Einstellungen. **Schlüssel, Token und Verbindungszeichenfolgen gehören nie ins
Repository**, sondern in Key Vault, in die Anwendungseinstellungen oder in GitHub-Secrets (LN-05).

## Ressourcen

Alle Ressourcen liegen in der Ressourcengruppe `rg-marketsentiment`.

| Aufgabe | Name | Dienst und Tarif | Region |
|---|---|---|---|
| Frontend und API | `stapp-marketsentiment` | Static Web Apps, Free | East US 2 |
| Importe (Timer) | `func-ms-import` | Function App, Flex Consumption, Node.js 22, 512 MB | Sweden Central |
| Datenbankserver | `sql-marketsentiment-l3` | Azure SQL Server | Sweden Central |
| Datenbank | `sqldb-marketsentiment` | Azure SQL Free Tier, Serverless, max. 2 vCores, 32 GB | Sweden Central |
| API-Schlüssel der Datenquellen | `kv-marketsentiment-l3` | Key Vault, Standard | Sweden Central |
| Protokolle und Fehler | `appi-marketsentiment` | Application Insights | Sweden Central |
| Speicher für die Protokolle | `log-marketsentiment` | Log Analytics Workspace, 30 Tage | Sweden Central |
| Host-Speicher der Function App | `stmarketsentimentl3` | Storage Account, Standard LRS | Sweden Central |

Adresse der Anwendung: <https://ambitious-tree-0fbf6380f.8.azurestaticapps.net>
(wird bei jedem Merge in `main` aktualisiert).

## Zugänge

| Zugang | Wer | Wie |
|---|---|---|
| Azure-Abo und alle Ressourcen | Ewa (Technical Lead), Rolle Owner | [Azure-Portal](https://portal.azure.com) |
| Datenbank | Ewa als Microsoft-Entra-Administrator | nur Anmeldung über Entra ID, kein SQL-Passwort |
| Datenbank | Function App `func-ms-import` | Managed Identity, Datenbankrolle `rolle_import` (`db/004_rolle_import.sql`) |
| Schlüssel im Key Vault lesen | Function App `func-ms-import` | Managed Identity, Rolle Key Vault Secrets User |
| Import-Code veröffentlichen | GitHub Actions, nur Branch `main` | Identität `id-github-import-deploy` über OpenID Connect, Rolle Website Contributor nur auf `func-ms-import` |

Wer Zugriff auf das Portal braucht, meldet sich beim Technical Lead.

Noch nicht eingerichtet, folgt mit den jeweiligen Tickets:

- Der Datenbankzugang für die API fehlt (MS-80). Er folgt, sobald `/api` nur noch angemeldet erreichbar ist (MS-33).
- Die Schlüssel für Finnhub und Alpha Vantage liegen noch nicht im Key Vault, siehe `import/README.md`.
- Der Datenbanknutzer `app_api` ist nicht angelegt. Ein Nutzer mit Passwort geht erst, wenn die reine
  Entra-Anmeldung am SQL Server ausgeschaltet wird.

### SQL-Firewall

Die Regel `AllowAllWindowsAzureIps` lässt Verbindungen aus Azure zu (Pflichtenheft Kap. 3.3). Das gilt für alle
Azure-Dienste, auch für fremde. Der Schutz ist deshalb die Anmeldung über Entra ID. Für Wartungsarbeiten gibt der
Technical Lead kurz die eigene IP-Adresse frei und löscht die Regel danach wieder.

### Datenbankbenutzer der Function App

Der Benutzer ist einmalig von Hand angelegt, weil er von der Identität in Azure abhängt. Wird die Function App neu
erstellt, muss er gelöscht und neu angelegt werden:

```sql
CREATE USER [func-ms-import] FROM EXTERNAL PROVIDER;
ALTER ROLE rolle_import ADD MEMBER [func-ms-import];
```

## Abweichungen vom Pflichtenheft v0.3

| Thema | Pflichtenheft | Umgesetzt | Grund |
|---|---|---|---|
| Region | West Europe | Sweden Central | Microsoft lässt in West Europe zurzeit keine neuen Kunden zu. In Germany West Central meldet Azure SQL für dieses Abo „Provisioning is restricted“. |
| Region Static Web App | West Europe | East US 2 | Azure bietet den Dienst nur in Central US, East US 2, West US 2, West Europe und East Asia an. Statische Dateien werden weltweit verteilt, aber die API läuft in den USA. |
| Abo | Azure for Students (LN-08) | Azure Free Account | Das Students-Abo erlaubt nur fünf Regionen, und in keiner davon gibt es Static Web Apps. West Europe ist dort ebenfalls gesperrt. |

### Geprüfte Alternativen

Geprüft am 19.12.2026 mit Testanfragen an Azure (ohne etwas anzulegen) und der Microsoft-Dokumentation.

| Alternative | Ergebnis |
|---|---|
| Azure for Students weiter nutzen | Geht nicht mit Static Web Apps, siehe oben. |
| West Europe freischalten lassen | Nur per Support-Anfrage. Microsoft nennt als Voraussetzung vorhandene Ressourcen in der Region oder einen klaren geschäftlichen Bedarf. |
| API in Europa statt in den USA | Möglich mit Static Web Apps Standard (ca. 8 bis 10 € pro Monat) und der API in einer eigenen Function App. Passt nicht zur Vorgabe „nur kostenlose Tarife“. |

## Auto-Pause der Datenbank

Azure zeigt für die Datenbank eine Auto-Pause von 60 Minuten an. Im Free Tier gelten laut Microsoft aber fest
**15 Minuten**, wie im Pflichtenheft geplant. Ein Test am 19.12.2026 bestätigt das: Ohne Verbindung pausierte die neue
Datenbank rund 15 Minuten nach dem Anlegen.

Die zwei Importläufe pro Tag aus dem Pflichtenheft (ca. 48.000 von 100.000 vCore-Sekunden im Monat) passen damit ins
Freikontingent. Offene Verbindungen, zum Beispiel in SQL Server Management Studio, verhindern die Pause und verbrauchen
Kontingent. Deshalb nach der Arbeit immer trennen. Ist das Kontingent aufgebraucht, pausiert die Datenbank bis zum
Monatsende, Kosten entstehen dabei nicht.

## Kosten und Laufzeit

- Im Free Account ist die Kostengrenze aktiv, es wird nichts abgerechnet.
- Der Free Account endet **etwa am 18.01.2027**. Vorher auf Pay-as-you-go umstellen, sonst wird die Anwendung abgeschaltet.
- Der Budget-Alarm `budget-marketsentiment` (5 pro Monat in der Währung des Kontos) schickt bei 25, 50 und 80 % eine E-Mail
  an die Owner des Abos. Er warnt nur und stoppt nichts. Nach der Umstellung gibt es keine Kostengrenze mehr.
- Nach Projektende die Ressourcengruppe `rg-marketsentiment` löschen, damit sind alle Ressourcen entfernt.
