// GET /api/methodik: Werte für die Seite "Sentiment-Analyse" (LF-11, LF-14).
//
// Die Werte sind fest im Code, weil sie das Verfahren beschreiben und sich nur mit einer neuen Version ändern.
// Die Bewertungslogik soll dieselben Konstanten verwenden, damit Anzeige und Berechnung nicht auseinanderlaufen.

export const METHODIK = Object.freeze({
  bewertung: {
    schritte: [
      'Überschrift (doppelt) und Zusammenfassung verbinden',
      'In Wörter zerlegen, Stoppwörter entfernen',
      'Mit Lexikon vergleichen: +1 positiv, −1 negativ',
      'Verneinung in den 3 Wörtern davor dreht das Vorzeichen',
      's = (P − N) / (P + N + 2)',
      'positiv > 0,05 · negativ < −0,05 · sonst neutral',
    ],
    formel: 's = (P − N) / (P + N + 2)',
    gewichtUeberschrift: 2,
    verneinungFensterWoerter: 3,
    schwellen: { positiv: 0.05, negativ: -0.05 },
  },
  skala: { min: 0, neutral: 50, max: 100 },
  gewichtung: {
    nachrichten: 0.8,
    kurs: 0.2,
    halbwertszeitTage: 7,
    mindestanzahlNachrichten: 5,
  },
  kalibrierung: {
    // Wird vor der Vorabversion ermittelt (LF-11). Bis dahin null, das Frontend zeigt dann "– %".
    uebereinstimmungProzent: null,
    anzahlSchlagzeilen: 50,
  },
  lexikon: { quelle: 'Loughran-McDonald Master Dictionary' },
});

export async function methodik() {
  return {
    status: 200,
    jsonBody: METHODIK,
    headers: { 'Cache-Control': 'public, max-age=3600' },
  };
}
