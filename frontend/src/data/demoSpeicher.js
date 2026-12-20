import { kennzahlen, auswertungen } from './beispieldaten.js';

const speicher = 'ms.demo.auswertungen.v1';

function eigeneLesen() {
  const eigene = JSON.parse(sessionStorage.getItem(speicher) ?? '[]');
  if (!Array.isArray(eigene)) throw new Error('Ungültiger Sitzungsspeicher');
  return eigene;
}

export function auswertungenLesen() {
  return [...eigeneLesen(), ...auswertungen];
}

export async function speichern() {
  const eigene = eigeneLesen();
  if (eigene.length + auswertungen.length >= 50) return 'Maximal 50 Auswertungen möglich.';
  const k = kennzahlen;
  const snapshot = {
    id: crypto.randomUUID(), name: k.ticker + ' · Demo ' + (eigene.length + 1),
    ticker: k.ticker, zeitraum: k.zeitraum, score: k.gesamtScore, meldungen: k.meldungen,
    positiv: k.verteilung.positiv, negativ: k.verteilung.negativ, trend: k.trend,
  };
  sessionStorage.setItem(speicher, JSON.stringify([snapshot, ...eigene]));
  return 'Testauswertung in diesem Tab gespeichert.';
}
