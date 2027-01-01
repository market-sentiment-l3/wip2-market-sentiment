# Importe

Azure Functions (JavaScript, Node.js 22, Programmiermodell v4) für Nachrichten- und Kursdaten. Diese Implementierung liefert
die Provider-Clients, das Datenmapping, die SQL-Persistenz und die Importabläufe für MS-36 und MS-38. Die zeitliche
Ausführung/Scheduling ist separat in MS-39 eingeordnet.

| Datei | Inhalt |
|---|---|
| `src/lib/finnhub.js` | Finnhub Company News und Datenmapping |
| `src/lib/alpha_vantage.js` | Alpha Vantage TIME_SERIES_DAILY und Schlusskurse |
| `src/lib/import_ablauf.js` | Importabläufe, Fehlerisolierung und Laufprotokoll |
| `src/lib/import_speicher.js` | SQL-Persistenz und providerweite Quotenreservierung |
| `src/lib/schluessel.js` | API-Schlüssel prüfen, ohne Schlüsselwerte auszugeben |
| `test` | Tests mit `node --test` |

Beide Importe berücksichtigen aktive Wertpapiere, die mindestens ein Nutzer beobachtet. Da die Tabelle `dbo.beobachtung`
Row-Level Security verwendet, lesen die Importe nicht die persönlichen Listen. Sie verwenden stattdessen den anonymisierten
Zähler `dbo.import_wertpapier` aus `db/006_import_wertpapier.sql`.

## API-Schlüssel und Key Vault

Schlüssel gehören **nie** ins Repository, in Jira oder in einen Chat, sondern nur in den Key Vault
`kv-marketsentiment-l3`:

| Datenquelle | Name im Key Vault | Einstellung im Code |
|---|---|---|
| Finnhub | `finnhub-api-key` | `FINNHUB_API_KEY` |
| Alpha Vantage | `alphavantage-api-key` | `ALPHAVANTAGE_API_KEY` |

Azure-Portal → `kv-marketsentiment-l3` → Geheimnisse → Generieren/Importieren. Danach `func-ms-import` neu starten, damit
der Schlüssel sofort gilt. Wer keinen Zugriff auf den Key Vault hat, meldet sich beim Technical Lead. Die Werte der
Function App müssen auf Key-Vault-Verweise zeigen; lokal stehen die Werte nur in `local.settings.json` (nicht committen).

## Kontingente und Fallback

Die Kontingente werden providerweit in Azure SQL reserviert, sodass sie auch bei parallelen Function-Instanzen und
Neustarts gelten:

- Finnhub: höchstens 60 Aufrufe in jedem rollierenden 60-Sekunden-Fenster.
- Alpha Vantage: höchstens 5 Aufrufe in jedem rollierenden 60-Sekunden-Fenster und 25 Aufrufe in jedem rollierenden
  24-Stunden-Fenster. Der Import stoppt beim Erreichen des Limits und protokolliert den Lauf.

Das Alpha-Vantage-Kontingent kann für viele beobachtete Wertpapiere zu klein sein. Für den produktiven Betrieb ist ein
höheres Kontingent für das Bildungsprojekt bei Alpha Vantage anzufragen.

Als Alternative für Kursdaten kann **Twelve Data** eingesetzt werden. Dafür ist ein separater Adapter erforderlich;
die Datenbankspalte `quelle` hält den tatsächlichen Anbieter fest. API-Schlüssel auch für diesen Anbieter nur im Key Vault
hinterlegen.

## Datenbankmigrationen

Vor dem Einsatz müssen die Datenbankskripte in Reihenfolge ausgeführt werden, insbesondere
`db/006_import_wertpapier.sql` und `db/007_import_api_abruf.sql`. Beide sind wiederholt ausführbar. Das erste Skript
füllt die anonymisierte Zähltabelle anhand bestehender Beobachtungen und richtet den Trigger für künftige Änderungen ein.
Für den initialen Abgleich wird die bestehende RLS-Policy innerhalb derselben Transaktion kurz deaktiviert und vor dem
Commit wieder aktiviert; bei einem Fehler wird alles zurückgerollt. Daher muss die Migration von einer Person mit
Berechtigung zum Ändern der Security Policy ausgeführt werden. Das zweite Skript richtet das gemeinsame Quotenprotokoll ein.

## Lokal starten und testen

Voraussetzung: Node.js 22 und Azure Functions Core Tools 4.

```bash
cd import
npm install
cp local.settings.example.json local.settings.json   # Windows: copy
npm test
npm start
```

Die Importabläufe werden später von den geplanten Functions aus MS-39 aufgerufen. Nach einem Merge in `main` veröffentlicht
`.github/workflows/import-deploy.yml` Änderungen unter `import/`; bei Pull Requests laufen die Import-Tests.
