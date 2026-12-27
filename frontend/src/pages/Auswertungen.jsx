import { useState } from 'react';
import { Karte, Seitenkopf, Tabelle, vorzeichen, zahl } from '../components/Bausteine.jsx';
import { auswertungen as beispiele } from '../data/beispieldaten.js';

const MAX_VERGLEICH = 2;

// Titel, Feld, Nachkommastellen, Einheit der Werte, Einheit der Differenz
const ZEILEN = [
  ['Gesamt-Score', 'score', 1, '', ' Punkte'],
  ['Analysierte Meldungen', 'meldungen', 0, '', ''],
  ['Anteil positiv', 'positiv', 0, ' %', ' Prozentpunkte'],
  ['Anteil negativ', 'negativ', 0, ' %', ' Prozentpunkte'],
  ['Stimmungstrend', 'trend', 1, ' Punkte', ' Punkte'],
];

// LF-18: gespeicherte Auswertungen verwalten und zwei davon vergleichen.
export default function Auswertungen() {
  const [auswertungen, setAuswertungen] = useState(beispiele);
  const [markiert, setMarkiert] = useState([2, 1]);
  const voll = markiert.length === MAX_VERGLEICH;
  const [a, b] = markiert.map((id) => auswertungen.find((x) => x.id === id));

  const umschalten = (id) =>
    setMarkiert((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : alt.length < MAX_VERGLEICH ? [...alt, id] : alt));

  function loeschen(x) {
    if (!window.confirm(`Auswertung „${x.name}“ löschen?`)) return;
    setMarkiert((alt) => alt.filter((id) => id !== x.id));
    setAuswertungen((alt) => alt.filter((y) => y.id !== x.id));
  }

  return (
    <>
      <Seitenkopf titel="Auswertungen" text="Gespeicherte Momentaufnahmen vergleichen. Die Werte ändern sich nach dem Speichern nicht mehr." />

      <Karte>
        <div className="card-head"><h2>Gespeicherte Auswertungen</h2><span className="lbl">{auswertungen.length} von 50</span></div>
        {!auswertungen.length && <p>Keine gespeicherten Auswertungen.</p>}
        {!!auswertungen.length && (
          <Tabelle label="Gespeicherte Auswertungen">
            <table>
              <thead><tr><th>Vergleich</th><th>Name</th><th className="breit">Wertpapier</th><th className="breit">Zeitraum</th><th className="num">Score</th><th className="num">Aktion</th></tr></thead>
              <tbody>
                {auswertungen.map((x) => (
                  <tr key={x.id}>
                    <td><input type="checkbox" aria-label={`${x.name} zum Vergleich markieren`} checked={markiert.includes(x.id)} disabled={voll && !markiert.includes(x.id)} onChange={() => umschalten(x.id)} /></td>
                    <td><b>{x.name}</b><div className="lbl schmal">{x.ticker} · {x.zeitraum}</div></td><td className="breit">{x.ticker}</td><td className="lbl breit">{x.zeitraum}</td>
                    <td className="num">{zahl(x.score, 1)}</td>
                    <td className="num"><button type="button" className="btn" aria-label={`${x.name} löschen`} onClick={() => loeschen(x)}>Löschen</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Tabelle>
        )}
        <span role="status">
          <b>{markiert.length} von {MAX_VERGLEICH} ausgewählt.</b>{' '}
          {voll ? 'Entferne eine Auswahl, um eine andere Auswertung zu vergleichen.' : 'Wähle zwei Auswertungen zum Vergleich.'}
        </span>
        <span className="lbl">Beispieldaten: Gelöschte Einträge sind nach dem Neuladen wieder da.</span>
      </Karte>

      {a && b && (
        <Karte titel={`Vergleich: ${a.name} ↔ ${b.name}`}>
          <Tabelle label="Vergleich der Auswertungen">
            <table className="vergleich">
              <thead><tr><th>Kennzahl</th><th className="num">{a.name}</th><th className="num">{b.name}</th><th className="num">Differenz</th></tr></thead>
              <tbody>
                {ZEILEN.map(([titel, feld, stellen, einheit, differenz]) => (
                  <tr key={feld}>
                    <td>{titel}</td>
                    <td className="num" data-label={a.name}>{zahl(a[feld], stellen)}{einheit}</td>
                    <td className="num" data-label={b.name}>{zahl(b[feld], stellen)}{einheit}</td>
                    <td className="num" data-label="Differenz"><b>{vorzeichen(b[feld] - a[feld], stellen)}{differenz}</b></td>
                  </tr>
                ))}
                <tr>
                  <td>Verfahrensversion</td>
                  <td className="num" data-label={a.name}>{a.verfahren_version}</td>
                  <td className="num" data-label={b.name}>{b.verfahren_version}</td>
                  <td className="num" data-label="Differenz"><b>{a.verfahren_version === b.verfahren_version ? 'gleich' : 'verschieden'}</b></td>
                </tr>
              </tbody>
            </table>
          </Tabelle>
          <span className="lbl">Differenz = {b.name} minus {a.name}</span>
        </Karte>
      )}
    </>
  );
}
