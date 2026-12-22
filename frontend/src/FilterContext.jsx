import { createContext, useContext, useEffect, useState } from 'react';
import { wertpapiere } from './data/beispieldaten.js';

const FilterContext = createContext(null);
const schluessel = 'market-sentiment.filter.v1';
export const zeitraeume = [7, 30, 90];

export function useFilter() {
  return useContext(FilterContext);
}

// Lokale Kalendertage einschließlich heute, auch bei Zeitumstellung.
function datum(d) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((teil) => String(teil).padStart(2, '0')).join('-');
}

function zeitraum(tage) {
  const start = new Date();
  const bis = datum(start);
  start.setDate(start.getDate() - tage + 1);
  return { tage, von: datum(start), bis };
}

function laden() {
  let daten;
  try {
    daten = JSON.parse(localStorage.getItem(schluessel));
  } catch {
    // Ohne Browserspeicher bleiben die Filter in dieser Sitzung nutzbar.
  }
  const liste = wertpapiere.map((w) => w.ticker)
    .filter((t) => !Array.isArray(daten?.liste) || daten.liste.includes(t));
  const ticker = liste.includes(daten?.ticker) ? daten.ticker : liste[0] ?? '';
  const tage = zeitraeume.includes(daten?.tage) ? daten.tage : 30;
  return { liste, ticker, tage };
}

export function FilterProvider({ children }) {
  const [standard, setStandard] = useState(laden);
  const [speicherFehler, setSpeicherFehler] = useState(false);
  const [art, setzeArt] = useState('Alle');
  const [wahl, setWahl] = useState(standard.ticker);
  const [bereich, setBereich] = useState(() => zeitraum(standard.tage));
  const beobachtet = wertpapiere.filter((w) => standard.liste.includes(w.ticker));
  const optionen = beobachtet.filter((w) => art === 'Alle' || w.art === art);
  const ticker = optionen.some((w) => w.ticker === wahl) ? wahl : optionen[0]?.ticker ?? '';

  useEffect(() => {
    try {
      localStorage.setItem(schluessel, JSON.stringify(standard));
      setSpeicherFehler(false);
    } catch {
      setSpeicherFehler(true);
    }
  }, [standard]);

  function setArt(neu) {
    setzeArt(neu);
    const passend = beobachtet.filter((w) => neu === 'Alle' || w.art === neu);
    setWahl(passend.some((w) => w.ticker === ticker) ? ticker : passend[0]?.ticker ?? '');
  }

  function umschalten(t) {
    const { liste } = standard;
    const neu = liste.includes(t) ? liste.filter((x) => x !== t) : [...liste, t];
    const ersatz = neu.includes(standard.ticker) ? standard.ticker : neu[0] ?? '';
    setStandard({ ...standard, liste: neu, ticker: ersatz });
    if (t === wahl) setWahl('');
  }

  const { von, bis } = bereich;
  const fehler = !von || !bis ? 'Bitte beide Daten eingeben.'
    : von >= bis ? 'Von muss vor Bis liegen.' : '';

  return (
    <FilterContext.Provider value={{
      art, setArt, ticker, setTicker: setWahl, optionen, beobachtet, umschalten,
      standard, setStandard, speicherFehler, bereich, fehler,
      schnellwahl: (tage) => setBereich(zeitraum(tage)),
      datumSetzen: (feld, wert) => setBereich({ ...bereich, tage: null, [feld]: wert }),
    }}>
      {children}
    </FilterContext.Provider>
  );
}
