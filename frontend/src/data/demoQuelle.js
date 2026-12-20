import { speichern } from './demoSpeicher.js';
import { kennzahlen, nachrichten, verlauf, wertpapiere, kursverlauf } from './beispieldaten.js';

export function dashboard() {
  return { demo: true, kennzahlen, nachrichten, verlauf, wertpapiere, speichern };
}

export function marktdaten() {
  return {
    demo: true, kursverlauf, momentum: 84, datenstand: 'aktuell',
    korrelation: { wert: '0,31', text: 'mittel · 21 Wertepaare' },
  };
}
