# Datenbank

Skripte für `sqldb-marketsentiment` (Azure SQL). Grundlage: Pflichtenheft v0.3, Kap. 5 und 6.1 · Ticket MS-31

| Skript | Inhalt |
|---|---|
| `001_schema.sql` | 11 Tabellen mit Schlüsseln, Prüfregeln und Indizes |
| `002_rls.sql` | Row-Level Security: Jede Person sieht nur ihre eigenen Daten |
| `003_startwertpapiere.sql` | NVDA, MSFT, SAP, SPY, TSLA |
| `004_rolle_import.sql` | Rolle `rolle_import`: Rechte der Import-Functions (MS-80) |
| `005_rolle_api.sql` | Rolle `rolle_api`: Rechte der API (MS-80) |
| `006_import_wertpapier.sql` | Anonymisierte Zähler beobachteter Wertpapiere für die Importe (MS-36/MS-38) |
| `007_import_api_abruf.sql` | Gemeinsames API-Quota-Ledger zur Einhaltung der Provider-Limits (MS-36/MS-38) |
| `tests/pruefung.sql` | Automatische Prüfung, läuft nie in Azure |

## Ausführen

Der Technical Lead führt die Skripte in der Reihenfolge der Nummern in Azure aus. Alle lassen sich beliebig oft
wiederholen, vorhandene Tabellen und Daten bleiben unverändert.

**Änderungen:** Sobald ein Skript in Azure gelaufen ist, kommt jede Änderung in ein neues Skript mit der nächsten freien Nummer. Eine
geänderte `001_schema.sql` hätte auf vorhandene Tabellen keine Wirkung.

**Test:** Bei jeder Änderung unter `db/` führt GitHub alle Skripte in einem Wegwerf-SQL-Server mehrfach aus und prüft sie.

## Row-Level Security in der API verwenden

Die API setzt auf derselben Verbindung vor jeder Abfrage die ID des angemeldeten Nutzers:

```sql
EXEC sp_set_session_context @key = N'benutzer_id', @value = @id, @read_only = 1;
```

Ohne diese ID sind `beobachtung`, `einstellung` und `auswertung` scheinbar leer, auch im Azure-Portal.
Die Tabelle `benutzer` ist wie im Pflichtenheft nicht geschützt, weil die API sie beim Login ohne ID lesen muss.

## Aggregierte Beobachtungsliste für Importe

Die RLS-geschützte Tabelle `beobachtung` ist pro Nutzer isoliert. Der Import braucht aber die Vereinigungsmenge aller
beobachteten Wertpapiere. `006_import_wertpapier.sql` erstellt daher eine Tabelle mit nur `wertpapier_id` und der Anzahl
der Beobachtungen. Für den initialen Abgleich wird die RLS-Policy innerhalb derselben SQL-Transaktion kurz deaktiviert
und vor dem Commit wieder aktiviert; ein Fehler rollt die gesamte Migration zurück. Ein Trigger pflegt den Zähler bei
Einfügen und Löschen; die Importrolle erhält ausschließlich Leserechte auf diese aggregierte Tabelle. Persönliche
Beobachtungslisten und Benutzer-IDs werden nicht offengelegt. Das Skript muss von einer Person mit Berechtigung zum
Ändern der Security Policy ausgeführt werden.

## API-Aufrufslimits

`007_import_api_abruf.sql` erstellt das gemeinsame Protokoll der reservierten Provider-Aufrufe. Die Importrolle darf die
Zeitstempel lesen, neue Aufrufe eintragen und alte Einträge nach zwei Tagen entfernen. Die Quotenreservierung verwendet
eine SQL-Sperre und zählt providerweit über alle Function-Instanzen: Finnhub maximal 60 Aufrufe in 60 Sekunden; Alpha Vantage
maximal 5 in 60 Sekunden sowie maximal 25 in einem rollierenden 24-Stunden-Fenster.

## Entscheidungen, bei denen das Pflichtenheft nicht eindeutig ist

| Thema | Pflichtenheft | Im Skript |
|---|---|---|
| URL einer Nachricht | Kap. 6.3: eindeutig. LF-08: Eine Nachricht kann zu mehreren Wertpapieren gehören. | Eindeutig je Wertpapier |
| Fehlender Quellenname | LF-07: Pflichtfeld. LF-10: darf fehlen. | Pflichtfeld, der Import schreibt `unbekannt` und setzt `qualitaet` auf `unvollstaendig` |
| Werte mit Umlaut | Text: „läuft“, „unvollständig“. Diagramm: `unvollstaendig` | Ohne Umlaut: `laeuft`, `unvollstaendig` |
| Schreiben für andere Nutzer | RLS filtert nur das Lesen | Zusätzlich gesperrt |

## Noch nicht enthalten

- Sicht `v_datenstatus` (LF-10)
- Tabellen `alarm_regel` und `benachrichtigung` (Kann-Umfang, LF-23)
- Einträge für das Lexikon

## Testdaten

Erfundene Nachrichten und Kurse zum Testen liegen in [`testdaten/`](testdaten/README.md) (MS-82).
