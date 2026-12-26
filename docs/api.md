# API-Schnittstelle zwischen Backend und Frontend

Ticket MS-53 · Stand 26.12.2026 · Backend: Natnael Keleta · Frontend: Luisa Cordes (Abstimmung offen)

Dieses Dokument legt fest, welche Endpunkte es gibt und wie die Daten aussehen. Backend (MS-33 bis MS-35) und Frontend
(MS-44, MS-46, MS-47) können damit parallel arbeiten. Grundlage ist das Pflichtenheft v0.4, Kap. 5, 6 und 8. Wo das
Pflichtenheft nichts festlegt, steht der Vorschlag in [Ergänzungen zum Pflichtenheft](#ergänzungen-zum-pflichtenheft).

Alle Zahlen und Nachrichten in den Beispielen sind erfunden. Lange Listen sind auf wenige Einträge gekürzt.

## Übersicht

| Methode und Pfad | Zweck | Umfang | Ticket |
|---|---|---|---|
| [`GET /api/health`](#get-apihealth) | Läuft die API? | Technik | MS-32, fertig |
| [`GET /api/methodik`](#get-apimethodik) | Quellen, Verfahren, Schwellen, Gewichtung | Soll | MS-32, fertig |
| [`GET /api/me`](#get-apime) | Eigenes Profil | Muss | MS-33 |
| [`GET /api/wertpapiere`](#get-apiwertpapiere) | Wertpapiere suchen | Muss | MS-34 |
| [`GET /api/beobachtungsliste`](#get-apibeobachtungsliste) | Eigene Beobachtungsliste | Muss | MS-34 |
| [`POST /api/beobachtungsliste`](#post-apibeobachtungsliste) | Wertpapier hinzufügen | Muss | MS-34 |
| [`DELETE /api/beobachtungsliste/{wertpapier_id}`](#delete-apibeobachtungslistewertpapier_id) | Wertpapier entfernen | Muss | MS-34 |
| [`GET /api/einstellungen`](#get-apieinstellungen) | Eigene Einstellungen | Muss | MS-34 |
| [`PUT /api/einstellungen`](#put-apieinstellungen) | Einstellungen speichern | Muss | MS-34 |
| [`GET /api/sentiment`](#get-apisentiment) | Score, Verteilung, Trend, Verlauf | Muss | MS-35 |
| [`GET /api/nachrichten`](#get-apinachrichten) | Bewertete Nachrichten, 25 je Seite | Muss | MS-35 |
| [`GET /api/nachrichten/{id}`](#get-apinachrichtenid) | Detail mit Treffern und Rechnung | Muss | MS-35 |
| [`GET /api/kurse`](#get-apikurse) | Kursverlauf und Kurs-Score | Muss | noch keinem Ticket zugeordnet |
| [`GET /api/datenstatus`](#get-apidatenstatus) | Datenstand je Wertpapier | Muss | Daten MS-39, Endpunkt noch keinem Ticket zugeordnet |
| [`GET /api/auswertungen`](#get-apiauswertungen) | Eigene Auswertungen | Muss | MS-35 |
| [`POST /api/auswertungen`](#post-apiauswertungen) | Auswertung speichern | Muss | MS-35 |
| [`GET /api/auswertungen/{id}`](#get-apiauswertungenid) | Eine Auswertung öffnen | Muss | MS-35 |
| [`DELETE /api/auswertungen/{id}`](#delete-apiauswertungenid) | Eine Auswertung löschen | Muss | MS-35 |
| [`GET /api/auswertungen/vergleich`](#get-apiauswertungenvergleich) | Zwei Auswertungen vergleichen | Muss | MS-35 |
| [`GET /api/rangliste`](#get-apirangliste) | Scores aller beobachteten Wertpapiere | Soll | noch keinem Ticket zugeordnet |
| [`GET /api/lexikon`](#get-apilexikon) | Lexikon durchsuchen | Soll, Ergänzung | noch keinem Ticket zugeordnet |
| [`GET /api/korrelation`](#get-apikorrelation) | Korrelation Sentiment und Kurs | Kann | – |
| [`GET`, `POST`, `DELETE /api/alarme`](#apialarme) | Schwellenwert-Regeln | Kann | – |
| [`GET`, `PUT /api/benachrichtigungen`](#apibenachrichtigungen) | Benachrichtigungen | Kann | – |

Ein eigenes `GET /api/dashboard` gibt es nicht. Das Dashboard lädt `/api/sentiment`, `/api/nachrichten` und
`/api/rangliste` parallel, so wie im Pflichtenheft beschrieben (Abbildung 13).

### Welche Seite braucht was?

| Seite | Endpunkte |
|---|---|
| Kopfzeile, alle Seiten | `/api/me`, `/api/beobachtungsliste` (Auswahlliste im Filter), `/api/einstellungen` (Vorbelegung) |
| Dashboard | `/api/sentiment`, `/api/nachrichten`, `/api/rangliste`, `/api/methodik`, `POST /api/auswertungen` |
| Nachrichten | `/api/nachrichten`, `/api/nachrichten/{id}` |
| Marktdaten | `/api/kurse`, `/api/korrelation` (Kann) |
| Sentiment-Analyse | `/api/methodik`, `/api/lexikon` |
| Wertpapiere | `/api/wertpapiere`, `/api/beobachtungsliste`, `/api/rangliste` (Score und Datenstand) |
| Auswertungen | `/api/auswertungen`, `/api/auswertungen/vergleich` |
| Einstellungen | `/api/einstellungen`, `/api/beobachtungsliste`, `/api/alarme` (Kann) |

## Allgemeine Regeln

- **Format:** JSON in UTF-8. Bei `POST` und `PUT` schickt das Frontend `Content-Type: application/json`.
- **Feldnamen:** Kleinbuchstaben mit Unterstrich und ohne Umlaute (`letzter_import`). Bei Nachrichten, Kursen und
  Auswertungen gelten Luisas kurze Namen, siehe [Zuordnung zur Datenbank](#zuordnung-zur-datenbank).
- **Datum:** `JJJJ-MM-TT`, zum Beispiel `2026-12-02`.
- **Zeitpunkt:** ISO 8601 in UTC mit `Z`. Das Frontend rechnet in Ortszeit um. Felder mit Zeitpunkt enden auf `_am`
  oder heißen `zeit`, `letzter_import` und `letzte_nachricht`.
- **Zahlen:** immer als Zahl, nie als Text. Komma, Vorzeichen und Prozentzeichen ergänzt das Frontend.
- **Scores:** 0 bis 100 mit einer Nachkommastelle. Der `wert` einer einzelnen Nachricht liegt zwischen −1 und +1.
- **Anteile:** 0 bis 1 (`0.46` bedeutet 46 %). `aenderung` bei Kursen und Felder mit `_prozent` enthalten
  dagegen Prozentwerte (`1.36` bedeutet 1,36 %).
- **Fehlende Werte:** Das Feld ist immer vorhanden und hat den Wert `null`. Leere Listen sind `[]`.
- **Listen:** Kurze Listen kommen direkt als Array. Listen mit Seiten oder Zeitraum stehen in einem Objekt.
- **Keine Ersatzdaten:** Fehlen Werte oder schlägt ein Aufruf fehl, zeigt das Frontend keine Beispieldaten an.
- **Filterwechsel:** Kommt die Antwort zu einer alten Auswahl verspätet an, verwirft das Frontend sie.
- **Anmeldung:** Alle Endpunkte sind nur angemeldet erreichbar (Umsetzung mit MS-33). Die Person ergibt sich immer aus
  der Anmeldung. Das Frontend schickt nie eine `benutzer_id`.

### Gemeinsame Parameter

| Parameter | Bedeutung |
|---|---|
| `wertpapier` | Ticker, zum Beispiel `NVDA`. Unbekannter Ticker: 404. |
| `von`, `bis` | Zeitraum einschließlich beider Tage, Tage in UTC. Beide sind Pflicht. `von` darf nicht nach `bis` liegen, höchstens 365 Tage einschließlich beider Grenzen. Sonst 400. |
| `seite` | Seitennummer ab 1, Standard 1. Eine Seite hat 25 Einträge. Hinter der letzten Seite ist die Liste leer. |

`wertpapier` steht für die Auswahl (Parameter, Anfrage, Kopf der Antwort). In einzelnen Listeneinträgen heißt der Ticker
`ticker`. Die `wertpapier_id` brauchen nur Beobachtungsliste und Einstellungen.

### Feste Werte

| Feld | Werte |
|---|---|
| `typ` | `Aktie`, `ETF`, `Index` |
| `klasse` | `positiv`, `neutral`, `negativ` |
| `status` (Datenstand) | `aktuell`, `veraltet`, `keine_daten` |
| `qualitaet` | `ok`, `unvollstaendig` |
| `quelle_typ` | `API`, `RSS`, `TEST` |
| `rolle` | `nutzer`, `admin` |

## Fehlerformat

Jeder Fehler der API hat denselben Aufbau (Pflichtenheft Kap. 8, umgesetzt in `api/src/lib/fehler.js`):

```json
{ "fehler": "SAP steht schon auf deiner Beobachtungsliste.", "code": "BEREITS_VORHANDEN" }
```

`fehler` ist ein deutscher Text zum Anzeigen. Auf `code` kann das Frontend reagieren, der Wert ändert sich nicht.

| Status | `code` | Wann | Frontend |
|---|---|---|---|
| 400 | `UNGUELTIGE_EINGABE` | Parameter oder Inhalt fehlt oder ist ungültig | Text anzeigen |
| 401 | `NICHT_ANGEMELDET` | Keine gültige Anmeldung | Zur Login-Seite |
| 403 | `KONTO_GESPERRT` | `ist_aktiv = 0` | „Konto gesperrt“ anzeigen |
| 404 | `NICHT_GEFUNDEN` | Datensatz fehlt oder gehört einer anderen Person | Text anzeigen |
| 409 | `BEREITS_VORHANDEN` | Wertpapier steht schon auf der Beobachtungsliste | Text anzeigen |
| 409 | `LIMIT_ERREICHT` | Mehr als 20 Wertpapiere oder 50 Auswertungen | Text anzeigen |
| 500 | `SERVERFEHLER` | Unerwarteter Fehler | Text anzeigen, erneut versuchen anbieten |
| 503 | `DATENBANK_NICHT_ERREICHBAR` | Datenbank startet gerade, das dauert bis zu einer Minute | „Datenbank wird gestartet“, später erneut laden |
| 503 | `DATENBANK_NICHT_KONFIGURIERT` | Zugang zur Datenbank fehlt | Text anzeigen |

**Achtung bei 401:** Das Pflichtenheft (Kap. 3.4) wandelt 401 in eine Weiterleitung nach `/login` um. Ein `fetch()` folgt
ihr und bekommt HTML mit Status 200 statt JSON. Das Frontend prüft deshalb zusätzlich, ob `Content-Type` mit
`application/json` beginnt. Wenn nicht, leitet es zur Login-Seite. Wird das in MS-33 anders gelöst, ändert sich diese Stelle.

## Endpunkte

### GET /api/health

Fragt die Datenbank nicht an. Mit `?pruefen=datenbank` wird die Verbindung getestet, `datenbank` ist dann `erreichbar`.

```json
{ "status": "ok", "zeit": "2026-12-02T22:15:00.000Z", "datenbank": "konfiguriert" }
```

### GET /api/methodik

Werte für das Panel „Datenquellen & Analyseweg“ und die Seite Sentiment-Analyse. Ohne Datenbank sind `letzter_import` und
`lexikon.groesse` gleich `null`. `trefferquote_prozent` bleibt `null` bis zur Kalibrierung (MS-43).

> **Noch anzupassen:** Der Endpunkt liefert sieben Felder zurzeit in anderer Schreibweise, siehe
> [Offene Punkte](#offene-punkte), Nr. 1. Das Beispiel zeigt die vereinbarten Namen.

```json
{
  "quellen": [
    { "name": "Finnhub", "typ": "nachrichten", "rolle": "primär", "letzter_import": "2026-12-02T22:07:41.000Z" },
    { "name": "RSS", "typ": "nachrichten", "rolle": "Ergänzung", "letzter_import": "2026-12-02T22:07:55.000Z" },
    { "name": "Alpha Vantage", "typ": "kurse", "rolle": "primär", "letzter_import": "2026-12-02T22:15:20.000Z" }
  ],
  "verfahren": {
    "name": "lexikon",
    "version": "1.0",
    "schritte": [
      "Überschrift (doppelt) und Zusammenfassung verbinden",
      "In Wörter zerlegen, Stoppwörter entfernen",
      "Mit Lexikon vergleichen: +1 positiv, −1 negativ",
      "Verneinung in den 3 Wörtern davor dreht das Vorzeichen",
      "s = (P − N) / (P + N + 2)",
      "positiv > 0,05 · negativ < −0,05 · sonst neutral"
    ],
    "formel": "s = (P − N) / (P + N + 2)",
    "gewicht_ueberschrift": 2,
    "verneinung_fenster_woerter": 3
  },
  "schwellen": { "positiv": 0.05, "negativ": -0.05 },
  "skala": { "min": 0, "neutral": 50, "max": 100 },
  "gewichtung": {
    "nachrichten": 0.8,
    "kurse": 0.2,
    "halbwertszeit_tage": 7,
    "mindestanzahl_nachrichten": 5,
    "formel": "Score = 50 + 50 · Σ(wᵢ · sᵢ) / Σwᵢ mit wᵢ = 0,5^(tᵢ / 7)"
  },
  "kalibrierung": { "trefferquote_prozent": null, "anzahl_schlagzeilen": 50 },
  "lexikon": { "quelle": "Loughran-McDonald Master Dictionary und projekteigene Liste", "groesse": 2700 }
}
```

### GET /api/me

Das Frontend ruft diesen Endpunkt nach der Anmeldung als ersten auf. Beim ersten Mal wird der Benutzer angelegt.

```json
{
  "benutzer_id": 7,
  "anzeigename": "max.muster@example.org",
  "rolle": "nutzer",
  "erstellt_am": "2026-12-01T09:12:30Z",
  "letzter_login_am": "2026-12-02T18:40:05Z"
}
```

Fehler: 403 `KONTO_GESPERRT`.

### GET /api/wertpapiere

`?suche=sap&typ=Aktie`, beide Parameter sind freiwillig. Gesucht wird in Ticker und Name ohne Unterschied zwischen Groß-
und Kleinschreibung. Es kommen nur aktive Wertpapiere, sortiert nach Ticker.

```json
[
  { "wertpapier_id": 3, "ticker": "SAP", "name": "SAP SE (US-Listing)", "typ": "Aktie", "markt": "NYSE", "waehrung": "USD" }
]
```

Fehler: 400 bei unbekanntem `typ`.

### GET /api/beobachtungsliste

Dieselben Felder wie bei den Wertpapieren, dazu der Zeitpunkt des Hinzufügens. Höchstens 20 Einträge, sortiert nach Ticker.
Bei einer neuen Person ist die Liste leer (`[]`).

```json
[
  { "wertpapier_id": 1, "ticker": "NVDA", "name": "NVIDIA Corp.", "typ": "Aktie", "markt": "NASDAQ", "waehrung": "USD", "hinzugefuegt_am": "2026-12-01T09:15:00Z" },
  { "wertpapier_id": 4, "ticker": "SPY", "name": "SPDR S&P 500 ETF", "typ": "ETF", "markt": "NYSE Arca", "waehrung": "USD", "hinzugefuegt_am": "2026-12-01T09:16:10Z" }
]
```

### POST /api/beobachtungsliste

Anfrage:

```json
{ "wertpapier_id": 3 }
```

Antwort `201` mit dem neuen Eintrag:

```json
{ "wertpapier_id": 3, "ticker": "SAP", "name": "SAP SE (US-Listing)", "typ": "Aktie", "markt": "NYSE", "waehrung": "USD", "hinzugefuegt_am": "2026-12-02T18:41:00Z" }
```

Fehler: 404 bei unbekanntem Wertpapier, 409 `BEREITS_VORHANDEN`, 409 `LIMIT_ERREICHT` ab dem 21. Eintrag.

### DELETE /api/beobachtungsliste/{wertpapier_id}

Antwort `204` ohne Inhalt, 404 wenn das Wertpapier nicht auf der Liste steht. War es das Standard-Wertpapier, gilt danach
wieder das erste Wertpapier der Liste.

### GET /api/einstellungen

Ohne gespeicherte Einstellungen kommen 30 Tage und das erste Wertpapier der Beobachtungsliste, `geaendert_am` ist dann
`null`. Ist die Beobachtungsliste leer, sind auch die beiden Felder zum Wertpapier `null`.

```json
{
  "standard_zeitraum_tage": 30,
  "standard_wertpapier_id": 1,
  "standard_wertpapier": "NVDA",
  "geaendert_am": "2026-12-02T18:45:00Z"
}
```

### PUT /api/einstellungen

Anfrage, beide Felder sind Pflicht. `standard_wertpapier_id` darf `null` sein, zum Beispiel bei leerer Beobachtungsliste.
Dann gilt das erste Wertpapier der Liste.

```json
{ "standard_zeitraum_tage": 7, "standard_wertpapier_id": 3 }
```

Antwort `200` im Format von `GET`:

```json
{
  "standard_zeitraum_tage": 7,
  "standard_wertpapier_id": 3,
  "standard_wertpapier": "SAP",
  "geaendert_am": "2026-12-02T18:50:00Z"
}
```

Fehler: 400, wenn der Zeitraum nicht 7, 30 oder 90 ist oder das Wertpapier nicht auf der eigenen Beobachtungsliste steht.

### GET /api/sentiment

`?wertpapier=NVDA&von=2026-11-03&bis=2026-12-02`

```json
{
  "wertpapier": "NVDA",
  "von": "2026-11-03",
  "bis": "2026-12-02",
  "score": { "gesamt": 63.4, "nachrichten": 65.1, "kurse": 56.8 },
  "skala": { "min": 0, "neutral": 50, "max": 100 },
  "gewichtung": { "nachrichten": 0.8, "kurse": 0.2, "halbwertszeit_tage": 7 },
  "anzahl": 412,
  "anzahl_je_klasse": { "positiv": 190, "neutral": 127, "negativ": 95 },
  "verteilung": { "positiv": 0.46, "neutral": 0.31, "negativ": 0.23 },
  "trend": 4.2,
  "wenig_daten": false,
  "enthaelt_testdaten": false,
  "aktualitaet": {
    "letzter_import": "2026-12-02T22:07:41Z",
    "letzte_nachricht": "2026-12-02T20:40:00Z",
    "status": "aktuell"
  },
  "verlauf": [
    { "tag": "2026-11-03", "gesamt": 59.2, "nachrichten": 60.0, "kurse": 55.9 },
    { "tag": "2026-12-02", "gesamt": 63.4, "nachrichten": 65.0, "kurse": 57.0 }
  ],
  "verfahren": "lexikon",
  "verfahren_version": "1.0"
}
```

- `anzahl` zählt nur bewertete Nachrichten. Sie stimmt mit `gesamt` von `/api/nachrichten` ohne Klassenfilter überein.
- `trend` ist der Gesamt-Score am Ende minus der am Anfang des Verlaufs, in Punkten.
- `verlauf` hat höchstens einen Eintrag je Tag, aufsteigend sortiert. Tage ohne Werte fehlen.
- `wenig_daten` ist `true` bei weniger als 5 Nachrichten. Das Frontend graut den Score dann aus.
- Fehlen Kurse, ist `score.kurse` gleich `null` und `score.gesamt` gleich dem Nachrichten-Score. Das Frontend zeigt
  dazu einen Hinweis.

Gibt es im Zeitraum keine Daten, ist das kein Fehler. Die Antwort hat Status 200, und das Frontend zeigt „Keine Daten im
Zeitraum“:

```json
{
  "wertpapier": "NVDA",
  "von": "2026-01-01",
  "bis": "2026-01-07",
  "score": { "gesamt": null, "nachrichten": null, "kurse": null },
  "skala": { "min": 0, "neutral": 50, "max": 100 },
  "gewichtung": { "nachrichten": 0.8, "kurse": 0.2, "halbwertszeit_tage": 7 },
  "anzahl": 0,
  "anzahl_je_klasse": { "positiv": 0, "neutral": 0, "negativ": 0 },
  "verteilung": { "positiv": null, "neutral": null, "negativ": null },
  "trend": null,
  "wenig_daten": true,
  "enthaelt_testdaten": false,
  "aktualitaet": { "letzter_import": "2026-12-02T22:07:41Z", "letzte_nachricht": null, "status": "keine_daten" },
  "verlauf": [],
  "verfahren": "lexikon",
  "verfahren_version": "1.0"
}
```

### GET /api/nachrichten

`?wertpapier=NVDA&von=2026-11-03&bis=2026-12-02&klasse=positiv&seite=1`. `klasse` ist freiwillig, ohne den Parameter kommen
alle Klassen. Die neuesten Nachrichten stehen zuerst. Das Dashboard nimmt die ersten Einträge von Seite 1.

```json
{
  "wertpapier": "NVDA",
  "von": "2026-11-03",
  "bis": "2026-12-02",
  "klasse": "positiv",
  "seite": 1,
  "seiten": 8,
  "seitengroesse": 25,
  "gesamt": 190,
  "enthaelt_testdaten": true,
  "nachrichten": [
    {
      "id": 5012,
      "ticker": "NVDA",
      "titel": "Nvidia posts record revenue as data center demand surges",
      "quelle": "Reuters",
      "quelle_typ": "API",
      "url": "https://example.org/nachrichten/5012",
      "zeit": "2026-12-02T20:40:00Z",
      "wert": 0.5,
      "klasse": "positiv",
      "qualitaet": "ok",
      "fehlende_felder": [],
      "ist_testdaten": false
    },
    {
      "id": 4987,
      "ticker": "NVDA",
      "titel": "[TEST] Improved forecast supports Nvidia",
      "quelle": "Muster Finance",
      "quelle_typ": "TEST",
      "url": null,
      "zeit": "2026-12-01T08:20:00Z",
      "wert": 0.6,
      "klasse": "positiv",
      "qualitaet": "unvollstaendig",
      "fehlende_felder": ["url"],
      "ist_testdaten": true
    }
  ]
}
```

- `gesamt`, `seiten` und `enthaelt_testdaten` gelten für alle Treffer, nicht nur für die aktuelle Seite.
- `fehlende_felder` kann `zusammenfassung`, `url` und `quelle` enthalten. Daraus entsteht der Tooltip „unvollständig, fehlt …“.
- Nicht bewertete Nachrichten (zum Beispiel deutsche) erscheinen nicht.

### GET /api/nachrichten/{id}

```json
{
  "id": 5012,
  "ticker": "NVDA",
  "titel": "Nvidia posts record revenue as data center demand surges",
  "zusammenfassung": "The company published its results for the third quarter.",
  "quelle": "Reuters",
  "quelle_typ": "API",
  "url": "https://example.org/nachrichten/5012",
  "zeit": "2026-12-02T20:40:00Z",
  "wert": 0.5,
  "klasse": "positiv",
  "qualitaet": "ok",
  "fehlende_felder": [],
  "ist_testdaten": false,
  "treffer": [
    { "begriff": "record revenue", "polaritaet": 1, "verneint": false, "feld": "titel", "gewicht": 2 }
  ],
  "rechnung": { "positiv": 2, "negativ": 0, "formel": "(2 - 0) / (2 + 0 + 2) = 0.5" },
  "verfahren": "lexikon",
  "verfahren_version": "1.0",
  "bewertet_am": "2026-12-02T22:08:10Z"
}
```

- `polaritaet` ist der Wert aus dem Lexikon (+1 oder −1). Bei `verneint: true` zählt der Treffer mit umgekehrtem
  Vorzeichen, das Frontend zeigt ihn durchgestrichen.
- `feld` ist `titel` (Überschrift) oder `zusammenfassung`. `gewicht` ist 2 in der Überschrift und sonst 1.
- `rechnung.positiv` (P) und `rechnung.negativ` (N) sind die Summen der Gewichte aller positiven und negativen Treffer, Verneinungen sind berücksichtigt.
- `rechnung.formel` ist der fertige Rechenweg nach s = (P − N) / (P + N + 2), mit Dezimalpunkt.

Fehler: 404, auch bei einer nicht bewerteten Nachricht.

### GET /api/kurse

`?wertpapier=NVDA&von=2026-11-03&bis=2026-12-02`

```json
{
  "wertpapier": "NVDA",
  "von": "2026-11-03",
  "bis": "2026-12-02",
  "waehrung": "USD",
  "quelle": "Alpha Vantage",
  "aenderung": 1.36,
  "momentum": 56.8,
  "enthaelt_testdaten": false,
  "aktualitaet": { "letzter_import": "2026-12-02T22:15:20Z", "letzter_handelstag": "2026-12-02", "status": "aktuell" },
  "kursverlauf": [
    { "tag": "2026-11-03", "schlusskurs": 180.0, "aenderung": 0.42 },
    { "tag": "2026-11-04", "schlusskurs": 181.26, "aenderung": 0.7 },
    { "tag": "2026-12-02", "schlusskurs": 182.45, "aenderung": -0.31 }
  ]
}
```

- `aenderung` ist in Prozent. Oben gilt sie für den ganzen Zeitraum, im `kursverlauf` gegenüber dem vorherigen Handelstag (`null` am ersten
  gespeicherten Tag).
- `momentum` ist der Kurs-Score: 50 + 5 · `aenderung`, begrenzt auf 0 bis 100. Er entspricht `score.kurse` aus `/api/sentiment`.
- `kursverlauf` enthält nur Handelstage. Die Index-Darstellung (Start = 100) rechnet das Frontend selbst:
  `schlusskurs / erster schlusskurs * 100`.
- Ohne Kurse im Zeitraum: Status 200, `kursverlauf` ist `[]`, `quelle`, `aenderung` und `momentum` sind `null`,
  `status` ist `keine_daten`.

### GET /api/datenstatus

Alle aktiven Wertpapiere, sortiert nach Ticker. Der Datenstand hängt nicht vom gewählten Zeitraum ab. `keine_daten` heißt hier:
Für das Wertpapier wurde noch nie etwas gespeichert.

```json
[
  {
    "wertpapier_id": 1,
    "ticker": "NVDA",
    "nachrichten": { "status": "aktuell", "letzter_import": "2026-12-02T22:07:41Z", "letzte_nachricht": "2026-12-02T20:40:00Z" },
    "kurse": { "status": "aktuell", "letzter_import": "2026-12-02T22:15:20Z", "letzter_handelstag": "2026-12-02", "erwarteter_handelstag": "2026-12-02" },
    "enthaelt_testdaten": false
  },
  {
    "wertpapier_id": 4,
    "ticker": "SPY",
    "nachrichten": { "status": "veraltet", "letzter_import": "2026-12-01T22:06:12Z", "letzte_nachricht": "2026-12-01T19:05:00Z" },
    "kurse": { "status": "aktuell", "letzter_import": "2026-12-02T22:15:20Z", "letzter_handelstag": "2026-12-02", "erwarteter_handelstag": "2026-12-02" },
    "enthaelt_testdaten": false
  }
]
```

Nachrichten sind veraltet, wenn der letzte erfolgreiche Import länger als 16 Stunden zurückliegt. Kurse sind veraltet, wenn
`letzter_handelstag` vor `erwarteter_handelstag` liegt.

### GET /api/auswertungen

Eigene Auswertungen, höchstens 50, neueste zuerst. `score` ist der Gesamt-Score, `meldungen` die Anzahl der
Nachrichten. `positiv`, `neutral` und `negativ` sind Anteile von 0 bis 1. Alle Werte sind eingefroren und ändern sich nicht mehr.

```json
[
  {
    "id": 15,
    "name": "NVDA Dezember",
    "ticker": "NVDA",
    "von": "2026-11-03",
    "bis": "2026-12-02",
    "score": 63.4,
    "nachrichten_score": 65.1,
    "kurs_score": 56.8,
    "meldungen": 412,
    "positiv": 0.46,
    "neutral": 0.31,
    "negativ": 0.23,
    "trend": 4.2,
    "gewichtung": { "nachrichten": 0.8, "kurse": 0.2, "halbwertszeit_tage": 7 },
    "verfahren_version": "1.0",
    "gespeichert_am": "2026-12-02T22:30:00Z"
  }
]
```

### POST /api/auswertungen

Das Frontend schickt nur die Auswahl. Die Kennzahlen berechnet die API neu. Gab es seit der Anzeige einen Import,
können sie vom Dashboard abweichen. Das Frontend zeigt deshalb nach dem Speichern die Werte aus der Antwort.
`name` hat 1 bis 100 Zeichen.

```json
{ "name": "NVDA Dezember", "wertpapier": "NVDA", "von": "2026-11-03", "bis": "2026-12-02" }
```

Antwort `201` mit den gespeicherten Werten:

```json
{
  "id": 15,
  "name": "NVDA Dezember",
  "ticker": "NVDA",
  "von": "2026-11-03",
  "bis": "2026-12-02",
  "score": 63.4,
  "nachrichten_score": 65.1,
  "kurs_score": 56.8,
  "meldungen": 412,
  "positiv": 0.46,
  "neutral": 0.31,
  "negativ": 0.23,
  "trend": 4.2,
  "gewichtung": { "nachrichten": 0.8, "kurse": 0.2, "halbwertszeit_tage": 7 },
  "verfahren_version": "1.0",
  "gespeichert_am": "2026-12-02T22:30:00Z"
}
```

Fehler: 400 bei ungültiger Eingabe, 404 bei unbekanntem Wertpapier, 409 `LIMIT_ERREICHT` ab der 51. Auswertung.

### GET /api/auswertungen/{id}

Antwort: ein einzelnes Objekt mit denselben Feldern wie in der Liste.

```json
{
  "id": 15,
  "name": "NVDA Dezember",
  "ticker": "NVDA",
  "von": "2026-11-03",
  "bis": "2026-12-02",
  "score": 63.4,
  "nachrichten_score": 65.1,
  "kurs_score": 56.8,
  "meldungen": 412,
  "positiv": 0.46,
  "neutral": 0.31,
  "negativ": 0.23,
  "trend": 4.2,
  "gewichtung": { "nachrichten": 0.8, "kurse": 0.2, "halbwertszeit_tage": 7 },
  "verfahren_version": "1.0",
  "gespeichert_am": "2026-12-02T22:30:00Z"
}
```

Fehler: 404, auch wenn die Auswertung einer anderen Person gehört (Testfall T-07).

### DELETE /api/auswertungen/{id}

Antwort `204` ohne Inhalt, sonst 404.

### GET /api/auswertungen/vergleich

`?ids=12,15`, genau zwei verschiedene IDs. Die erste ist `a`, die zweite `b`. `differenzen` ist immer b − a. Fehlt einer
der beiden Werte, ist die Differenz `null`.

```json
{
  "a": {
    "id": 12,
    "name": "NVDA November",
    "ticker": "NVDA",
    "von": "2026-10-04",
    "bis": "2026-11-02",
    "score": 56.1,
    "nachrichten_score": 56.5,
    "kurs_score": 54.5,
    "meldungen": 358,
    "positiv": 0.39,
    "neutral": 0.32,
    "negativ": 0.29,
    "trend": 1.8,
    "gewichtung": { "nachrichten": 0.8, "kurse": 0.2, "halbwertszeit_tage": 7 },
    "verfahren_version": "1.0",
    "gespeichert_am": "2026-11-02T22:30:00Z"
  },
  "b": {
    "id": 15,
    "name": "NVDA Dezember",
    "ticker": "NVDA",
    "von": "2026-11-03",
    "bis": "2026-12-02",
    "score": 63.4,
    "nachrichten_score": 65.1,
    "kurs_score": 56.8,
    "meldungen": 412,
    "positiv": 0.46,
    "neutral": 0.31,
    "negativ": 0.23,
    "trend": 4.2,
    "gewichtung": { "nachrichten": 0.8, "kurse": 0.2, "halbwertszeit_tage": 7 },
    "verfahren_version": "1.0",
    "gespeichert_am": "2026-12-02T22:30:00Z"
  },
  "differenzen": {
    "score": 7.3,
    "nachrichten_score": 8.6,
    "kurs_score": 2.3,
    "meldungen": 54,
    "positiv": 0.07,
    "neutral": -0.01,
    "negativ": -0.06,
    "trend": 2.4
  }
}
```

Fehler: 400, wenn es nicht genau zwei verschiedene IDs sind, 404, wenn eine davon nicht gefunden wird.

### GET /api/rangliste

`?von=2026-11-03&bis=2026-12-02`. Alle Wertpapiere der eigenen Beobachtungsliste, höchster Score zuerst. Einträge ohne Score
(`null`) stehen am Ende. `datenstand` ist der schlechtere Status von Nachrichten und Kursen aus `/api/datenstatus`.

```json
{
  "von": "2026-11-03",
  "bis": "2026-12-02",
  "enthaelt_testdaten": false,
  "eintraege": [
    { "wertpapier_id": 1, "ticker": "NVDA", "name": "NVIDIA Corp.", "typ": "Aktie", "score": 63.4, "wenig_daten": false, "datenstand": "aktuell" },
    { "wertpapier_id": 4, "ticker": "SPY", "name": "SPDR S&P 500 ETF", "typ": "ETF", "score": 51.0, "wenig_daten": false, "datenstand": "veraltet" }
  ]
}
```

### GET /api/lexikon

`?suche=profit&seite=1`. `suche` ist freiwillig und findet Teile des Begriffs. Sortiert nach Begriff.

```json
{
  "seite": 1,
  "seiten": 1,
  "seitengroesse": 25,
  "anzahl": 1,
  "eintraege": [
    { "begriff": "profit warning", "sprache": "en", "polaritaet": -1, "herkunft": "projekteigene Liste" }
  ]
}
```

## Kann-Umfang

Diese Endpunkte werden nur gebaut, wenn die Muss-Anforderungen stabil laufen. Die Felder sind ein Vorschlag nach Kap. 6.7.

### GET /api/korrelation

`?wertpapier=NVDA&von=2026-11-03&bis=2026-12-02`. Unter 10 Wertepaaren sind `wert` und `einordnung` gleich `null`.
`einordnung` ist `schwach`, `mittel` oder `stark`.

```json
{ "wertpapier": "NVDA", "von": "2026-11-03", "bis": "2026-12-02", "wert": 0.31, "paare": 20, "einordnung": "mittel", "enthaelt_testdaten": false }
```

### /api/alarme

`GET /api/alarme` liefert die eigenen Regeln. `richtung` ist `unter` oder `ueber`, `zustand` ist `aktiv` oder `ausgeloest`.

```json
[
  { "id": 2, "ticker": "TSLA", "schwelle": 40, "richtung": "unter", "aktiv": true, "zustand": "ausgeloest" }
]
```

`POST /api/alarme` legt eine Regel an und antwortet mit `201` und der neuen Regel im selben Format:

```json
{ "ticker": "TSLA", "schwelle": 40, "richtung": "unter" }
```

`DELETE /api/alarme/{id}` antwortet mit `204`.

### /api/benachrichtigungen

`GET /api/benachrichtigungen` liefert die eigenen Meldungen, neueste zuerst.

```json
[
  { "id": 9, "alarm_id": 2, "text": "TSLA ist unter 40 gefallen.", "score": 38.0, "zeit": "2026-12-02T22:09:00Z", "gelesen": false }
]
```

`PUT /api/benachrichtigungen/{id}/gelesen` hat keinen Inhalt und antwortet mit `204`.

## Abweichungen zu den Beispieldaten im Frontend

Vergleich mit `frontend/src/data/beispieldaten.js` (Stand `main` vom 26.12.2026). Die Datei bleibt unverändert, weil
MS-44 (PR 7) sie noch verwendet. Beim Anbinden sind diese Anpassungen nötig:

| Beispieldaten | API | Hinweis |
|---|---|---|
| `wertpapiere[].art` | `typ` | |
| `wertpapiere[].score` | `/api/rangliste`, `score` | eigener Aufruf |
| `wertpapiere[].datenstand` | `/api/rangliste`, `datenstand` | eigener Aufruf |
| `kennzahlen.ticker` | `wertpapier` | |
| `kennzahlen.zeitraum` (Text) | `von`, `bis` | Frontend formatiert |
| `kennzahlen.gesamtScore` | `score.gesamt` | |
| `kennzahlen.meldungen` | `anzahl` | |
| `kennzahlen.trend` | `trend` | gleich |
| `kennzahlen.verteilung` (46) | `verteilung` (0.46) | mal 100 rechnen |
| `kennzahlen.anzahl.positiv` usw. | `anzahl_je_klasse.positiv` usw. | `anzahl` ist in der API die Gesamtzahl |
| `kennzahlen.stand` (Text) | `aktualitaet.letzter_import` | Frontend formatiert |
| `verlauf[].tag` (`03.11.`) | `verlauf[].tag` (`2026-11-03`) | Frontend formatiert |
| `verlauf[].gesamt`, `nachrichten`, `kurse` | gleich | |
| `nachrichten[].id`, `ticker`, `titel`, `quelle`, `klasse`, `wert` | gleich | |
| `nachrichten[].zeit` (Text) | `zeit` (Zeitpunkt in UTC) | Frontend formatiert |
| `nachrichten[].test` | `ist_testdaten` | |
| `nachrichten[].unvollstaendig` | `qualitaet`, `fehlende_felder` | |
| `kursverlauf[].tag` (1, 2, 3 …) | `kursverlauf[].tag` (Datum) | |
| `kursverlauf[].index` | `kursverlauf[].schlusskurs` | Index im Frontend berechnen |
| `kursverlauf[].aenderung` | gleich | |
| `lexikon[]` | `/api/lexikon`, `eintraege[]` | Felder gleich, zusätzlich `sprache` |
| `auswertungen[].id`, `name`, `ticker`, `score`, `meldungen`, `trend` | gleich | |
| `auswertungen[].zeitraum` (Text) | `von`, `bis` | Frontend formatiert |
| `auswertungen[].positiv`, `negativ` (46) | `positiv`, `negativ` (0.46) | mal 100 rechnen |
| `regeln[].text` | `ticker`, `richtung`, `schwelle` | Kann, Frontend setzt den Text zusammen |
| `regeln[].zustand` (`ausgelöst`) | `zustand` (`ausgeloest`) | Kann |

Dazu zwei Abweichungen im Verhalten:

- `FilterContext.jsx` verlangt `von` vor `bis`. Laut Pflichtenheft ist auch ein einzelner Tag erlaubt. Die Grenze von
  365 Tagen prüft das Frontend noch nicht.
- Die Beobachtungsliste und die Einstellungen liegen noch im Browserspeicher und verwenden den Ticker. Die API braucht zum
  Speichern die `wertpapier_id`.

## Zuordnung zur Datenbank

Die kurzen Namen übersetzt das Backend beim Lesen und Schreiben:

| Endpunkt | API | Datenbank |
|---|---|---|
| Nachrichten | `id`, `titel`, `zeit` | `nachricht.nachricht_id`, `ueberschrift`, `veroeffentlicht_am` |
| Nachrichten | `wert` | `bewertung.score` |
| Kurse | `kursverlauf[].tag`, `aenderung` | `kurs.handelstag`, `veraenderung_prozent` |
| Kurse | `momentum` | wird für den Zeitraum berechnet (Kurs-Score) |
| Auswertungen | `id`, `name` | `auswertung.auswertung_id`, `bezeichnung` |
| Auswertungen | `score`, `meldungen` | `auswertung.gesamt_score`, `anzahl` |
| Auswertungen | `positiv`, `neutral`, `negativ` | `auswertung.anteil_pos`, `anteil_neu`, `anteil_neg` |
| Auswertungen | `trend` | `auswertung.trend_punkte` |
| alle | `ticker`, `wertpapier` | `wertpapier.ticker` über `wertpapier_id` |

## Ergänzungen zum Pflichtenheft

Diese Punkte legt das Pflichtenheft nicht oder anders fest:

| Ergänzung | Grund |
|---|---|
| `GET /api/lexikon` | Kap. 6.6 verlangt ein durchsuchbares Lexikon, in Kap. 8 fehlt der Endpunkt dafür. |
| `anzahl_je_klasse` in `/api/sentiment` | Das Ringdiagramm zeigt die Anzahl je Klasse, nicht nur Anteile (MS-55). |
| `letzte_nachricht` in `aktualitaet` | Kap. 6.5 verlangt die Anzeige „letzte Nachricht vor 2 Std.“. |
| `feld` und `gewicht` bei Treffern | Ohne sie lässt sich P nicht von Hand nachrechnen, weil die Überschrift doppelt zählt. |
| `wertpapier_id` statt `id` bei Wertpapieren | Abbildung 7 schreibt `id`. Der lange Name ist überall gleich. |
| `typ` nur bei `/api/wertpapiere` | Kap. 6.6 nennt `typ` für alle Lese-Endpunkte. Die Art grenzt aber nur die Auswahlliste ein, danach steht der Ticker fest. |
| Antwort von `POST /api/auswertungen` | Abbildung 14 nennt nur die ID. Mit allen Werten kann das Frontend sofort anzeigen, was gespeichert wurde. |
| `standard_wertpapier_id: null` | Sonst ließe sich der Zeitraum bei leerer Beobachtungsliste nicht speichern. |
| Kurze Feldnamen bei Nachrichten, Kursen und Auswertungen | Aus Luisas Entwurf, von Natnael am 26.12.2026 entschieden. Sie entsprechen den Namen im Frontend. |
| `wertpapier` statt `wertpapier_id` in `POST /api/auswertungen` | Abbildung 14 nennt die ID. Das Frontend filtert nach Ticker und müsste sie erst nachschlagen. |
| Status 500 | Für unerwartete Fehler, in Kap. 8 nicht genannt. |

## Offene Punkte

| Nr. | Punkt | Mit wem |
|---|---|---|
| 1 | `/api/methodik` umbenennen, bevor das Frontend es nutzt: `letzterImport`, `gewichtUeberschrift`, `verneinungFensterWoerter`, `halbwertszeitTage`, `mindestanzahlNachrichten`, `trefferquoteProzent`, `anzahlSchlagzeilen` in die Schreibweise mit Unterstrich | Natnael |
| 2 | Endpunkte, Feldnamen und die Tabelle der Abweichungen bestätigen | Luisa, Fatma |
| 3 | Die Bewertung (MS-41) muss `treffer` mit `begriff`, `polaritaet`, `verneint`, `feld` und `gewicht` speichern | Sesina |
| 4 | Rangliste und Dashboard müssen für dasselbe Wertpapier denselben Score zeigen. Kap. 6.7 berechnet die Rangliste aus `score_tag`, Kap. 6.5 den Zeitraum-Score aus den einzelnen Bewertungen. Vorschlag: überall die Formel aus Kap. 6.5 | Sesina |
| 5 | Die Sicht `v_datenstatus` aus Kap. 6.3 fehlt noch in `db/`. `import_lauf` speichert den Import je Quelle und nicht je Wertpapier | Milad, Ewa |
| 6 | `kurse`, `datenstatus`, `rangliste` und `lexikon` stehen in keinem Backend-Ticket. Vorschlag: in MS-35 aufnehmen | Natnael, Elisabeth |
| 7 | Weiterleitung bei 401 für `/api/*` in MS-33 klären, siehe [Fehlerformat](#fehlerformat) | Natnael |

## Gemeinsamer Test vor der Freigabe

Vorschlag von Luisa (Entwurf vom 24.12.2026):

1. Von NVDA auf SAP wechseln und sieben Tage wählen. Alle Aufrufe mit Zeitraum verwenden dieselbe Auswahl, eine
   verspätete NVDA-Antwort wird verworfen.
2. Score, Anzahl und Anteile im Dashboard mit der Antwort von `/api/sentiment` vergleichen.
3. Auswertung speichern, Filter wechseln, Auswertung öffnen. Ticker, Zeitraum und Werte sind unverändert.
4. Leere Liste, fehlenden Kurs, doppelten Eintrag und Datenbankstart einzeln prüfen. Es erscheinen keine erfundenen Werte.
5. Mit einem zweiten Testkonto prüfen, dass fremde Auswertungen nicht geöffnet, gelöscht oder verglichen werden können.

Änderungen an der Schnittstelle kommen per Pull Request in dieses Dokument, bevor sie umgesetzt werden.

## KI-Protokoll

Claude (Anthropic) hat dieses Dokument auf Natnaels Auftrag aus dem Pflichtenheft v0.4, dem Datenbankschema in `db/`, dem Code
in `api/` und den Beispieldaten im Frontend erstellt.
Luisas Entwurf vom 24.12.2026 wurde abgeglichen und in Teilen übernommen. Geprüft wurde, dass alle Beispiele gültiges JSON sind und die
Rechenwerte zu den Formeln im Pflichtenheft passen.
