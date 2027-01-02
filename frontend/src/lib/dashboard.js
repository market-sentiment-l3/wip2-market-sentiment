import { api } from './api.js';

export function auswahlPfade(ticker, { von, bis }) {
  const tage = (Date.parse(bis) - Date.parse(von)) / 86400000 + 1;
  if (!ticker || !(tage >= 1 && tage <= 365)) return null;
  const auswahl = new URLSearchParams({ wertpapier: ticker, von, bis });
  return {
    sentiment: 'sentiment?' + auswahl,
    nachrichten: 'nachrichten?' + auswahl + '&seite=1',
    kurse: 'kurse?' + auswahl,
    rangliste: 'rangliste?' + new URLSearchParams({ von, bis }),
  };
}

export function datum(tag) {
  return tag.split('-').reverse().join('.');
}

const zeitformat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });
export function zeit(wert) {
  return wert ? zeitformat.format(new Date(wert)) : '–';
}

export function prozent(anteil) {
  return anteil == null ? '–' : Math.round(anteil * 100) + ' %';
}

export function speichern({ wertpapier, von, bis }, name) {
  return api('auswertungen', {
    method: 'POST', body: { name: name.trim(), wertpapier, von, bis },
  });
}
