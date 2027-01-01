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

## API-Limit

Jeder Finnhub-Aufruf wird vorab in `dbo.import_api_abruf` reserviert. Eine transaktionale SQL-Sperre stellt sicher,
dass auch parallele Function-Instanzen zusammen höchstens 60 Abrufe in jedem rollierenden 60-Sekunden-Fenster ausführen.
Fehlgeschlagene Provider-Aufrufe zählen vorsichtshalber mit.

## API-Schlüssel und Key Vault

Der API-Schlüssel gehört **nicht** ins Repository, in Jira oder in einen Chat. Er wird im Key Vault
`kv-marketsentiment-l3` unter `finnhub-api-key` abgelegt und von der Function App als
`FINNHUB_API_KEY` bereitgestellt. Die vorhandene Hilfsfunktion `schluessel('FINNHUB_API_KEY')` prüft,
ob die Einstellung aufgelöst wurde, ohne den Schlüsselwert auszugeben.

Die Bereitstellung des kostenlosen Finnhub-Schlüssels und das Eintragen in den Key Vault müssen durch eine dazu
berechtigte Person erfolgen.

## Datenbankvoraussetzungen

Vor dem Einsatz müssen die Datenbankskripte in der nummerierten Reihenfolge ausgeführt werden. Die neuen Skripte:

- `db/006_import_wertpapier.sql`: anonymisierte Anzahl beobachteter Wertpapiere; bestehende RLS-Policy wird beim
  initialen Abgleich nur innerhalb einer Transaktion kurz deaktiviert und vor dem Commit wieder aktiviert.
- `db/007_import_api_abruf.sql`: persistentes Quotenprotokoll für Provider-Aufrufe.

Die Migration `006` muss von einer Person mit Berechtigung zum Ändern der Security Policy ausgeführt werden.
Der Import liest keine persönlichen Beobachtungslisten oder Benutzer-IDs.

## Ausführung und Tests

Die Importfunktion `importiereNachrichten(context)` ist für den späteren Aufruf durch die geplante Function aus MS-39
vorgesehen. Die Zeitplanung selbst ist nicht Bestandteil von MS-36.

Voraussetzung für Tests: Node.js 22.

```bash
cd import
npm ci
npm test
```

Der Importcode wird nach Merge in `main` über den bestehenden Workflow veröffentlicht. Ein Pull Request führt Tests aus,
aber deployt nicht.
