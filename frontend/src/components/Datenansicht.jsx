import { useEffect, useState } from 'react';
import { Seitenkopf } from './Bausteine.jsx';
import Filterleiste from './Filterleiste.jsx';

// MS-35 liefert später die Ladefunktionen für die ausgewählten Filter.
export function Datenansicht({ titel, text, laden, ticker, onTickerChange, children }) {
  const [zustand, setZustand] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setZustand({});
    async function starten() {
      try {
        const daten = await laden(signal);
        if (!signal.aborted) setZustand({ daten });
      } catch {
        if (!signal.aborted) setZustand({ fehler: true });
      }
    }
    starten();
    return () => controller.abort();
  }, [laden]);

  const { daten, fehler } = zustand;
  return (
    <>
      <Seitenkopf titel={titel} text={daten && text(daten)} demo={daten?.demo === true} />
      <Filterleiste ticker={ticker} onTickerChange={onTickerChange} />
      {fehler ? (
        <div className="error row" role="alert">
          Daten konnten nicht geladen werden.
          <button className="btn" onClick={() => window.location.reload()}>Seite neu laden</button>
        </div>
      ) : daten ? children(daten) : <p role="status">Daten werden geladen …</p>}
    </>
  );
}
