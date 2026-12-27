# MS-55 · Market Sentiment – Übergabe an Fatma

Stand 21.12.2026 · Luisa und Fatma · Designvorschlag zur gemeinsamen Abstimmung

[Konzept MS-55](https://market-sentiment.atlassian.net/browse/MS-55) bis 27.12.2026 · [Umsetzung MS-56](https://market-sentiment.atlassian.net/browse/MS-56) bis 03.01.2027 · Rückmeldungen bis 15.01.2027 einplanen.

## Einstieg

1. [Verbesserungsliste](MS-55-Verbesserungsliste.pdf) lesen. Seite 1 enthält die Gestaltung, Seiten 2 und 3 die acht Seiten mit Prüfzielen, Seite 4 die Reihenfolge.
2. [Mockup](Market-Sentiment.pdf) ansehen. Nacht auf Seiten 1–8, Tag auf Seiten 9–16. Für die [interaktive Vorschau](Market-Sentiment.html) die Datei herunterladen und lokal im Browser öffnen. Über „Abmelden“ gelangt man zum Login.
3. [Kurs-M Nacht](1-Kurs-M-Nacht.svg) und [Kurs-M Tag](1-Kurs-M-Tag.svg) sind die Vektordateien für die Kopfzeile. [Starttext für Codex](START-CODEX.md) im Projekt mitgeben.

## Was bereits vorhanden ist

Die Bestandsaufnahme im PDF bezieht sich auf den früheren Stand 630bdad. Auf main 0955715 ist [MS-48](https://market-sentiment.atlassian.net/browse/MS-48) bereits integriert. Bei Abweichungen zur Vorschau die Navigation bis einschließlich 900 px, Fokusmarkierungen, zugängliche Tabellenbereiche und Nachrichten-Buttons erhalten. 760 px betrifft die einspaltige Anordnung der Karten. FilterContext aus MS-45 weiterverwenden. Vor Beginn den aktuellen Stand von main und MS-44 prüfen.

## Gestaltung

Obere Navigation und Inhalte aus Mockup D, Variante C mit Kurs-M 01. Dunkel beim ersten Start, Moduswechsel auf allen Seiten ohne Verlust der Auswahl. Wahl lokal speichern. Systemschrift system-ui, sans-serif mit tabellarischen Ziffern. Seitentitel 34 px, mobil 28 px, Kartenüberschriften 18 px, Text 15 px, Hilfstext 13 px. Kartenradius und Abstand 16 px. Bedienflächen mindestens 44 px hoch.

| Rolle | Nacht | Tag |
|---|---|---|
| Hintergrund / Karte | #101927 / #19283D | #F1F5F9 / #FFFFFF |
| Text / Hilfstext | #EDF5FF / #B6C7DB | #15263C / #495B72 |
| Akzent / Vergleich | #58DFC1 / #B9ACFF | #006B5C / #6544B5 |
| Negativ / Neutral | #FF8895 / #899BB4 | #B42644 / #74859D |
| Hinweis / Linie | #FFCD80 / #354963 | #925000 / #D3DFEA |

Verlauf auf 0–100 mit Gesamtwert durchgezogen, Nachrichten gepunktet und Kurs-Score gestrichelt. Im Ringdiagramm die Anzahl je Klasse ergänzen. Kurse mit Währung zeigen, Tagesänderung mit Vorzeichen und Nulllinie.

## P1 · Priorisierte Änderungen für MS-56

| Seite | Aufgabe | Prüfkriterium |
|---|---|---|
| Login | Demo und Microsoft-Anmeldung trennen, Informationshinweis sichtbar halten | Demo öffnet das Dashboard, die echte Anmeldung bleibt vom Integrationsstand abhängig |
| Dashboard | Ticker, Zeitraum, vier Kennzahlen, Verlauf, Ring, Rangliste und Quellen gliedern | Ticker und Datenstand sind erkennbar, Testdaten gekennzeichnet |
| Nachrichten | Mobile Karten, Klassenfilter und Rechenweg im Detail | Kein ausgefiltertes Detail bleibt stehen, Tastaturbedienung funktioniert |
| Marktdaten | Kurs, Währung, Momentum und Tagesveränderung trennen | Index und echter Schlusskurs sind eindeutig unterscheidbar |
| Sentiment-Analyse | Rechenbeispiel, Gewichtung, Kalibrierung und Lexikon ordnen | Zwei positive und ein negativer Treffer ergeben 0,20 |
| Wertpapiere | Aktionen, Listenstatus und Limit 20 gut sichtbar machen | Entfernte Werte verschwinden auch im Filter |
| Auswertungen | Zwei Vergleichsnamen, Differenzen und Auswahlgrenze anzeigen | Eine dritte Auswahl ersetzt keine vorherige unbemerkt |
| Einstellungen | Startwerte, Speicherort und Konto trennen | Nach Neuladen gelten die gespeicherten Standardwerte |

## P2 · Nach dem Nutzertest

Bis 15.01. zuerst Bedienfehler und Lesbarkeit, danach Texte und Abstände nachbessern. Beide Modi bei 390, 768 und 1.440 px prüfen. Textkontrast mindestens 4,5:1. SAP und sieben Tage auswählen, Farbmodus und Seite wechseln, Auswahl kontrollieren.

Export, Benachrichtigungen, Korrelation und Azure-Vergleich bleiben optional. Chatbot separat in MS-79. Die Demo simuliert Werte und lokale Aktionen. Keine Demo-Berechnungen, fiktiven Meldungen, festen Datumsgrenzen oder HTML-Ereignishandler in die Produktivlogik übertragen.

## KI-Protokoll

Luisa ließ mit Codex alle acht Seiten prüfen, die Inhalte von Mockup D mit Variante C kombinieren, Tag- und Nachtansichten sowie Logo 01 erstellen und die Änderungen für MS-56 priorisieren. Die gemeinsame Abstimmung steht aus. Dieser Branch enthält ausschließlich Dokumentation und Entwurfsdateien.
