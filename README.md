# wip2-market-sentiment

Cloudbasierte Anwendung zur Analyse der Marktstimmung – WIP2, WS 2026/27, Projektgruppe L3.

## Frontend starten

Voraussetzung: Node.js 22

```bash
cd frontend
npm install
npm run dev
```

Danach läuft die Anwendung unter http://localhost:5173. Dort gilt immer eine Testperson als angemeldet.

## API starten

Die API liegt im Ordner `api` (Azure Functions, Node.js 22). Start und Einstellungen: [api/README.md](api/README.md).

## Aufbau

| Ordner | Inhalt |
|---|---|
| `frontend/src/pages` | eine Datei je Seite (Dashboard, Nachrichten, …) |
| `frontend/src/components` | wiederverwendbare Bausteine (Layout, Filterleiste, Karten) |
| `frontend/src/data` | fiktive Beispieldaten, bis die API angebunden ist |
| `api` | Azure Functions für `/api/...` |

## Deployment

Einrichtung in Azure, Veröffentlichung, Weg zurück und häufige Fehler: **[docs/deployment.md](docs/deployment.md)**

Der Workflow `.github/workflows/swa-deploy.yml` veröffentlicht Frontend und API auf Azure Static Web Apps:

- **Merge nach `main`:** Die Anwendung wird unter <https://ambitious-tree-0fbf6380f.8.azurestaticapps.net> aktualisiert.
- **Pull Request mit Änderungen an Frontend oder API:** Es entsteht eine Vorschau-Umgebung, der Link steht als Kommentar im Pull
  Request. Im Free-Tarif gibt es höchstens 3 gleichzeitig. Beim Schließen des Pull Requests wird sie gelöscht.

Das Deployment-Token liegt als GitHub-Secret `AZURE_STATIC_WEB_APPS_API_TOKEN`, nie im Code.

## Stand

Das Frontend zeigt aktuell **fiktive Beispieldaten**. Die Anmeldung mit Microsoft beschreibt [docs/MS-33.md](docs/MS-33.md). Datenbank und Importe folgen in eigenen Tickets (siehe Jira-Projekt MS).

## Arbeitsweise

- Ein Jira-Ticket = ein Branch = ein Pull Request, z. B. `MS-27-frontend-grundgeruest`
- Ticketnummer in jede Commit-Nachricht, z. B. `MS-27 Navigation ergänzt`
- Keine Passwörter oder API-Schlüssel ins Repository
- `main` ist geschützt: Änderungen nur per Pull Request mit mindestens einem Review

Alle Regeln mit Beispielen und Befehlen: [CONTRIBUTING.md](CONTRIBUTING.md)
