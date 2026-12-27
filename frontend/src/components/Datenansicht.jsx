import { useFilter } from '../FilterContext.jsx';
import { auswahlPfade, datum } from '../lib/dashboard.js';
import { Seitenkopf } from './Bausteine.jsx';
import Filterleiste from './Filterleiste.jsx';

export function Datenansicht({ titel, children }) {
  const { ticker, bereich, fehler } = useFilter();
  const pfade = !fehler && auswahlPfade(ticker, bereich);
  return (
    <>
      <Seitenkopf titel={titel} beispiele={false}
        text={pfade && ticker + ' · ' + datum(bereich.von) + ' – ' + datum(bereich.bis)} />
      <Filterleiste beispiele={false} />
      {!ticker ? <p role="status">Kein passendes Wertpapier ausgewählt.</p>
        : fehler ? null
        : !pfade ? <p role="alert">Bitte höchstens 365 Kalendertage auswählen.</p>
        : children(pfade)}
    </>
  );
}

export function Testhinweis({ daten }) {
  return daten?.enthaelt_testdaten ? <span className="pill hinweis">Fiktive Beispieldaten</span> : null;
}
