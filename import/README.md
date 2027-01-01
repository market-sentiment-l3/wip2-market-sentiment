# Importe

Azure Functions (JavaScript, Node.js 22, Programmiermodell v4) für Nachrichten- und Kursdaten. Das Import-Grundgerüst
liegt in der Function App `func-ms-import`.

## MS-36 – Finnhub-Nachrichtenimport

`src/lib/finnhub.js` ruft Finnhub Company News für alle aktiven Wertpapiere mit mindestens einer Beobachtung ab.
`src/lib/finnhub_import.js` ordnet die Nachrichten dem jeweiligen Wertpapier zu und protokolliert den Importlauf.
Finnhub verlangt einen Start- und Endtag; ohne eigene Vorgabe verwendet der Import die letzten 30 Tage.
Gespeichert werden Überschrift, Zusammenfassung, Quelle, Veröffentlichungszeitpunkt, URL und Ticker-Zuordnung.
Dubletten werden anhand URL bzw. SHA-256-Inhaltshash erkannt. Ein Fehler bei einem Wertpapier oder Datensatz wird
protokolliert und stoppt die übrigen Wertpapiere nicht.

## MS-38 – Alpha-Vantage-Kursimport

`src/lib/alpha_vantage.js` ruft `TIME_SERIES_DAILY` ab und mappt die täglichen Schlusskurse.
`src/lib/alpha_vantage_import.js` speichert oder aktualisiert die Werte je Wertpapier und Handelstag. Wiederholte
Importe erzeugen dadurch keine doppelten Tageskurse.

Für Alpha Vantage gelten gemeinsame, in Azure SQL reservierte Quoten: maximal fünf Aufrufe je rollierenden
60 Sekunden sowie 25 Aufrufe je rollierenden 24 Stunden. Wird eine Grenze erreicht, stoppt der Kursimport weitere
Provider-Aufrufe und protokolliert den Lauf. Das vorhandene Quotenprotokoll aus `db/007_import_api_abruf.sql`
wird gemeinsam mit Finnhub verwendet.

Das Alpha-Vantage-Free-Tier kann bei vielen beobachteten Wertpapieren zu klein sein. Für das Bildungsprojekt ist daher
ein höheres Kontingent beim Anbieter anzufragen. Als mögliche Alternative ist **Twelve Data** dokumentiert; dafür wäre
ein eigener Provider-Adapter nötig.

## API-Limits für Finnhub

Jeder Finnhub-Aufruf wird vorab in `dbo.import_api_abruf` reserviert. Eine transaktionale SQL-Sperre stellt sicher,
dass auch parallele Function-Instanzen zusammen höchstens 60 Abrufe in jedem rollierenden 60-Sekunden-Fenster ausführen.
Fehlgeschlagene Provider-Aufrufe zählen vorsichtshalber mit.

## API-Schlüssel und Key Vault

API-Schlüssel gehören **nicht** ins Repository, in Jira oder in einen Chat. Sie werden im Key Vault
`kv-marketsentiment-l3` hinterlegt:

| Datenquelle | Key-Vault-Geheimnis | Function-App-Einstellung |
|---|---|---|
| Finnhub | `finnhub-api-key` | `FINNHUB_API_KEY` |
| Alpha Vantage | `alphavantage-api-key` | `ALPHAVANTAGE_API_KEY` |

Die Werte werden der Function App über Key-Vault-Verweise bereitgestellt. Die Schlüsselbeantragung und das Hinterlegen
müssen durch eine dazu berechtigte Person erfolgen.

## Datenbankvoraussetzungen

Vor dem Einsatz müssen die Datenbankskripte in der nummerierten Reihenfolge ausgeführt werden. Die neuen Skripte:

- `db/006_import_wertpapier.sql`: anonymisierte Anzahl beobachteter Wertpapiere; bestehende RLS-Policy wird beim
  initialen Abgleich nur innerhalb einer Transaktion kurz deaktiviert und vor dem Commit wieder aktiviert.
- `db/007_import_api_abruf.sql`: persistentes Quotenprotokoll für Provider-Aufrufe.

Die Migration `006` muss von einer Person mit Berechtigung zum Ändern der Security Policy ausgeführt werden.
Der Import liest keine persönlichen Beobachtungslisten oder Benutzer-IDs.

## Ausführung und Tests

Die Funktionen `importiereNachrichten(context)` und `importiereKurse(context)` sind für den späteren Aufruf durch
die geplanten Functions aus MS-39 vorgesehen. Die Zeitplanung selbst ist nicht Bestandteil von MS-36 oder MS-38.

Voraussetzung für Tests: Node.js 22.

```bash
cd import
npm ci
npm test
```

Der Importcode wird nach Merge in `main` über den bestehenden Workflow veröffentlicht. Ein Pull Request führt Tests aus,
aber deployt nicht.
