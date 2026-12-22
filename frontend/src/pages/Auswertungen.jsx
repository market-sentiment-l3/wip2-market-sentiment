import { auswertungenLesen } from '../data/demoSpeicher.js';
import { useState } from 'react';
import { Karte, Seitenkopf, vorzeichen } from '../components/Bausteine.jsx';
import { auswertungen as beispiele } from '../data/beispieldaten.js';

const ZEILEN = [
  ['Gesamt-Score', 'score', 1],
  ['Analysierte Meldungen', 'meldungen', 0],
  ['Anteil positiv (%)', 'positiv', 0],
  ['Anteil negativ (%)', 'negativ', 0],
  ['Stimmungstrend', 'trend', 1],
];

// LF-18: gespeicherte Auswertungen öffnen und zwei davon vergleichen.
export default function Auswertungen() {
  const [{ liste: auswertungen, fehler }] = useState(() => {
    try {
      return { liste: auswertungenLesen() };
    } catch {
      return { liste: beispiele, fehler: true };
    }
  });
  const [markiert, setMarkiert] = useState([2, 1]);
  const umschalten = (id) =>
    setMarkiert((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : [...alt, id].slice(-2)));
  const [a, b] = markiert.map((id) => auswertungen.find((x) => x.id === id));

  return (
    <>
      <Seitenkopf titel="Auswertungen" text="Gespeicherte Momentaufnahmen öffnen und vergleichen" />

      {fehler && <p className="error" role="alert">Eigene Testauswertungen konnten nicht geladen werden.</p>}
      <Karte>
        <div className="card-head"><h2>Gespeicherte Auswertungen</h2><span className="row"><span className="lbl">{auswertungen.length} von 50</span><span className="tag">LF-18</span></span></div>
        <div className="table-wrap" tabIndex="0" role="region" aria-label="Gespeicherte Auswertungen, horizontal scrollbar">
          <table>
            <thead><tr><th /><th>Name</th><th>Wertpapier</th><th>Zeitraum</th><th className="num">Gesamt-Score</th></tr></thead>
            <tbody>
              {auswertungen.map((x) => (
                <tr key={x.id}>
                  <td><input type="checkbox" aria-label={`${x.name} zum Vergleich markieren`} checked={markiert.includes(x.id)} onChange={() => umschalten(x.id)} /></td>
                  <td><b>{x.name}</b></td><td>{x.ticker}</td><td className="lbl">{x.zeitraum}</td>
                  <td className="num">{x.score.toFixed(1).replace('.', ',')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <span className="lbl">Zwei Auswertungen markieren, um sie zu vergleichen. Werte werden beim Speichern eingefroren.</span>
      </Karte>

      {a && b && (
        <Karte titel={`Vergleich: ${a.name} ↔ ${b.name}`} tag="LF-18">
          <div className="table-wrap" tabIndex="0" role="region" aria-label="Vergleich der Auswertungen, horizontal scrollbar">
            <table>
              <thead><tr><th>Kennzahl</th><th className="num">{a.name}</th><th className="num">{b.name}</th><th className="num">Differenz</th></tr></thead>
              <tbody>
                {ZEILEN.map(([titel, feld, stellen]) => (
                  <tr key={feld}>
                    <td>{titel}</td>
                    <td className="num">{a[feld].toFixed(stellen).replace('.', ',')}</td>
                    <td className="num">{b[feld].toFixed(stellen).replace('.', ',')}</td>
                    <td className="num"><b>{vorzeichen(b[feld] - a[feld], stellen)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Karte>
      )}
    </>
  );
}
