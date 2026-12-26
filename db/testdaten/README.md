# Testdaten

Frei erfundene Nachrichten und Kurse, damit API, Dashboard und Score-Berechnung getestet werden können, bevor die
Importe laufen. Grundlage: Pflichtenheft Kap. 6.2 (LF-05, LF-25), Testfall T-12 · Ticket MS-82

| Datei | Inhalt |
|---|---|
| `nachrichten.csv` | 658 Nachrichten zu NVDA, MSFT, SAP, SPY und TSLA |
| `kurse.csv` | 440 Schlusskurse, Start um 100, an US-Handelstagen |
| `laden.js` | lädt die Daten oder entfernt sie wieder |
| `erzeugen.js` | erzeugt beide CSV-Dateien, jeder Lauf ergibt denselben Inhalt |

Die Daten reichen vom 01.10.2026 bis zum 05.02.2027. Geladen wird nur, was in der Vergangenheit liegt. Ein weiterer
Lauf ergänzt die Tage, die seitdem dazugekommen sind.

## Woran man Testdaten erkennt

- `ist_testdaten = 1` in `nachricht` und `kurs`, bei Nachrichten zusätzlich `quelle_typ = 'TEST'`
- Jede Überschrift beginnt mit `[TEST]`, jede URL mit `https://example.org/testdaten/`
- Die Aussagen über die Firmen sind erfunden und dürfen nicht als echte Nachrichten verwendet werden.

## Laden und entfernen

Das macht der Technical Lead. Nötig sind Node.js 22, `az login` und eine zeitweise Freigabe der eigenen IP-Adresse in
der Firewall der Datenbank.

```powershell
cd db/testdaten
npm ci
$env:SQL_SERVER = "sql-marketsentiment-l3.database.windows.net"
$env:SQL_DATABASE = "sqldb-marketsentiment"
npm run laden
npm run entfernen
```

- **Mehrfach laden** ist erlaubt, es entstehen keine Duplikate.
- **Echte Daten** werden nie geändert oder gelöscht. Gibt es für einen Tag schon einen echten Kurs, bleibt er stehen.
- **Bei einem Fehler** wird nichts gespeichert.
- **Nach Änderungen an den CSV-Dateien** erst entfernen, dann neu laden.

## Besondere Fälle

| Fall | Wo |
|---|---|
| T-13 Zuordnung zu SPY | „S&P 500 hits record“, 03.12.2026 |
| T-17 positiv | „Record revenue at Nvidia …“, 02.12.2026 |
| T-18 Verneinung | „No profit warning expected from Microsoft“, 02.12.2026 |
| T-23 Kurs +10 % | SAP vom 01.12. (100,00) bis 30.12.2026 (110,00), ladbar ab 31.12.2026 |
| Eine Nachricht zu zwei Wertpapieren | „Nvidia and Microsoft expand cloud partnership“, 08.12.2026 |
| Unvollständige Nachrichten | je eine ohne Zusammenfassung (TSLA), Quelle (SAP) und URL (NVDA) |
| Deutsche Nachricht, wird nicht bewertet | „SAP startet freundlich in die Handelswoche“, 07.12.2026 |

## Hinweise für andere Tickets

- **Kurs-Import (MS-38):** Beim Überschreiben eines Testkurses auch `quelle` und `ist_testdaten = 0` setzen. Sonst gilt
  der echte Kurs weiter als Testkurs und wird beim Entfernen gelöscht.
- **Bewertung und Scores (MS-41, MS-42):** Bewertungen und Tageswerte sind nicht enthalten, sie entstehen erst durch das
  Verfahren. Nach dem Entfernen müssen die Tageswerte in `score_tag` neu berechnet werden.
- **Datenstand (MS-39):** Das Laden schreibt keinen Eintrag in `import_lauf`, damit Testdaten nicht als frischer Import
  gelten.

## Herkunft

Erstellt am 26.12.2026 mit Claude (Claude Code) im Auftrag von Ewa Posnjak. Die Texte sind Vorlagen in `erzeugen.js`, die
mit festem Startwert zufällig verteilt werden. Es wurden keine echten Nachrichten oder Kurse übernommen.

Auftrag an die KI, zusammengefasst: „Bereite für MS-82 Beispieldaten für Nachrichten und Kurse und ein Ladeskript vor.
Die Daten sind als Testdaten gekennzeichnet, mehrfaches Laden erzeugt keine Duplikate, und sie lassen sich entfernen,
ohne echte Daten zu löschen.“
