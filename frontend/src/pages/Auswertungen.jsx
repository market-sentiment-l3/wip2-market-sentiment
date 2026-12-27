import { useState } from 'react';
import { Karte, Seitenkopf, Tabelle, vorzeichen, zahl } from '../components/Bausteine.jsx';
import { auswertungen } from '../data/beispieldaten.js';

const ZEILEN = [
  ['Gesamt-Score', 'score', 1],
  ['Analysierte Meldungen', 'meldungen', 0],
  ['Anteil positiv (%)', 'positiv', 0],
  ['Anteil negativ (%)', 'negativ', 0],
  ['Stimmungstrend', 'trend', 1],
];

// LF-18: gespeicherte Auswertungen öffnen und zwei davon vergleichen.
export default function Auswertungen() {
  const [markiert, setMarkiert] = useState([2, 1]);
  const umschalten = (id) =>
    setMarkiert((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : alt.length < 2 ? [...alt, id] : alt));
  const [a, b] = markiert.map((id) => auswertungen.find((x) => x.id === id));

  return (
    <>
      <Seitenkopf titel="Auswertungen" text="Gespeicherte Momentaufnahmen öffnen und vergleichen" />

      <Karte>
        <div className="card-head"><h2>Gespeicherte Auswertungen</h2><span className="row"><span className="lbl">{auswertungen.length} von 50</span><span className="tag">LF-18</span></span></div>
        <Tabelle label="Gespeicherte Auswertungen">
          <table>
            <thead><tr><th /><th>Name</th><th>Wertpapier</th><th>Zeitraum</th><th className="num">Gesamt-Score</th></tr></thead>
            <tbody>
              {auswertungen.map((x) => (
                <tr key={x.id}>
                  <td><input type="checkbox" aria-label={`${x.name} zum Vergleich markieren`} checked={markiert.includes(x.id)} disabled={markiert.length === 2 && !markiert.includes(x.id)} onChange={() => umschalten(x.id)} /></td>
                  <td><b>{x.name}</b></td><td>{x.ticker}</td><td className="lbl">{x.zeitraum}</td>
                  <td className="num">{zahl(x.score, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tabelle>
        <span className="lbl" role="status">{markiert.length === 2 ? 'Maximum erreicht. Entferne eine Auswahl für einen anderen Vergleich.' : 'Zwei Auswertungen zum Vergleich auswählen.'} Werte werden beim Speichern eingefroren.</span>
      </Karte>

      {a && b && (
        <Karte titel={`Vergleich: ${a.name} ↔ ${b.name}`} tag="LF-18">
          <Tabelle label="Vergleich der Auswertungen">
            <table>
              <thead><tr><th>Kennzahl</th><th className="num">{a.name}</th><th className="num">{b.name}</th><th className="num">Differenz</th></tr></thead>
              <tbody>
                {ZEILEN.map(([titel, feld, stellen]) => (
                  <tr key={feld}>
                    <td>{titel}</td>
                    <td className="num">{zahl(a[feld], stellen)}</td>
                    <td className="num">{zahl(b[feld], stellen)}</td>
                    <td className="num"><b>{vorzeichen(b[feld] - a[feld], stellen)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Tabelle>
        </Karte>
      )}
    </>
  );
}
