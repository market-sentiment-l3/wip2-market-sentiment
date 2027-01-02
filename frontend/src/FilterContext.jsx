import { createContext, useContext, useEffect, useState } from 'react';
import { leseFilter, zeitraumFehler } from './lib/filter.js';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApi } from './useApi.js';
import { listeAendern, speichern } from './api.js';

const FilterContext = createContext(null);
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

export function FilterProvider({ children }) {
  const liste = useApi('beobachtungsliste');
  const einstellungen = useApi('einstellungen');
  const [aktion, setAktion] = useState({});
  const { pathname, search, hash } = useLocation();
  const navigiere = useNavigate();
  const [start] = useState(() => leseFilter(search));
  // „Gespeichert“ und Fehler gehören zur Seite, auf der sie entstanden sind.
  useEffect(() => setAktion({}), [pathname]);
  const standard = {
    ticker: einstellungen.daten?.standard_wertpapier ?? '',
    tage: einstellungen.daten?.standard_zeitraum_tage ?? 30,
  };
  const [art, setzeArt] = useState(start.art);
  const [wahl, setWahl] = useState(start.ticker);
  const [auswahl, setBereich] = useState(start.bereich);
  const bereich = auswahl ?? zeitraum(standard.tage);
  const beobachtet = (liste.daten ?? []).map(w => ({ ...w, art: w.typ }));
  const optionen = beobachtet.filter((w) => art === 'Alle' || w.art === art);
  const gewuenscht = wahl ?? standard.ticker;
  const ticker = optionen.some((w) => w.ticker === gewuenscht) ? gewuenscht : optionen[0]?.ticker ?? '';

  async function aendern(arbeit, istListe) {
    setAktion({ aktiv: true });
    try {
      await arbeit();
      if (istListe) liste.neu();
      einstellungen.neu();
      setAktion({ gespeichert: !istListe });
    } catch (error) {
      setAktion({ fehler: error.message });
      if (istListe) liste.neu();
    }
  }

  function setArt(neu) {
    setzeArt(neu);
    const passend = beobachtet.filter((w) => neu === 'Alle' || w.art === neu);
    setWahl(passend.some((w) => w.ticker === ticker) ? ticker : passend[0]?.ticker ?? '');
  }

  const { von, bis } = bereich;
  const fehler = zeitraumFehler(von, bis);
  const bereit = Boolean(liste.daten && einstellungen.daten);

  // Erst nach dem Laden der Kontodaten ist der gewählte Ticker verlässlich.
  useEffect(() => {
    if (!bereit || !['/', '/marktdaten', '/nachrichten'].includes(pathname)) return;
    const parameter = new URLSearchParams(search);
    parameter.set('art', art);
    parameter.set('ticker', ticker);
    parameter.set('von', von);
    parameter.set('bis', bis);
    const neu = '?' + parameter.toString();
    if (neu !== search) navigiere({ pathname, search: neu, hash }, { replace: true });
  }, [bereit, pathname, search, hash, art, ticker, von, bis, navigiere]);

  return (
    <FilterContext.Provider value={{
      art, setArt, ticker, setTicker: setWahl, optionen, beobachtet, liste, einstellungen, aktion,
      umschalten: (id, entfernen) => aendern(() => listeAendern(id, entfernen), true),
      setStandard: (tage, id) => aendern(() => speichern(tage, id), false),
      standard, bereich, fehler,
      schnellwahl: (tage) => setBereich(zeitraum(tage)),
      datumSetzen: (feld, wert) => setBereich({ ...bereich, tage: null, [feld]: wert }),
    }}>
      {children}
    </FilterContext.Provider>
  );
}
