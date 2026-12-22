import { speichern } from './demoSpeicher.js';
import { kennzahlen, nachrichten, verlauf, wertpapiere, kursverlauf } from './beispieldaten.js';

export function dashboard(ticker = kennzahlen.ticker) {
  const papier = wertpapiere.find(w => w.ticker === ticker);
  const aktuell = { ...kennzahlen, ticker, gesamtScore: papier.score };
  return {
    demo: true, kennzahlen: aktuell, verlauf, wertpapiere,
    nachrichten: nachrichten.filter(n => n.ticker === ticker),
    speichern: () => speichern(aktuell),
  };
}

export function marktdaten() {
  return {
    demo: true, kursverlauf, momentum: 84, datenstand: 'aktuell',
    korrelation: { wert: '0,31', text: 'mittel · 21 Wertepaare' },
  };
}
