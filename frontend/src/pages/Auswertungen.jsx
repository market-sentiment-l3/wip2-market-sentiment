import { useState } from 'react';
import { ApiStatus, Karte, Seitenkopf, vorzeichen } from '../components/Bausteine.jsx';
import { useApi } from '../useApi.js';
import { api } from '../lib/api.js';

function format(wert, feld, stellen, differenz = false) {
  if (wert == null) return '–';
  const zahl = ['positiv', 'negativ'].includes(feld) ? wert * 100 : wert;
  return differenz ? vorzeichen(zahl, stellen) : zahl.toFixed(stellen).replace('.', ',');
}

const ZEILEN = [
  ['Gesamt-Score', 'score', 1],
  ['Analysierte Meldungen', 'meldungen', 0],
  ['Anteil positiv (%)', 'positiv', 0],
  ['Anteil negativ (%)', 'negativ', 0],
  ['Stimmungstrend', 'trend', 1],
];

// LF-18: gespeicherte Auswertungen öffnen und zwei davon vergleichen.
export default function Auswertungen() {
  const [markiert, setMarkiert] = useState([]);
  const [offen, setOffen] = useState(null);
  const [loeschen, setLoeschen] = useState({});
  const liste = useApi('auswertungen');
  const auswertungen = liste.daten ?? [];
  const detail = useApi(offen && 'auswertungen/' + offen);
  const vergleich = useApi(markiert.length === 2 ? 'auswertungen/vergleich?ids=' + markiert.join(',') : null);

  async function entfernen(x) {
    if (!window.confirm(`Auswertung „${x.name}“ löschen?`)) return;
    setLoeschen({ aktiv: true });
    try {
      await api('auswertungen/' + x.id, { method: 'DELETE' });
      setMarkiert(alt => alt.filter(id => id !== x.id));
      setOffen(alt => alt === x.id ? null : alt);
      liste.neu();
      setLoeschen({});
    } catch (error) {
      setLoeschen({ fehler: error.message });
    }
  };
  const umschalten = (id) =>
    setMarkiert((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : [...alt, id]));
  const { a, b, differenzen } = vergleich.daten ?? {};

  return (
    <>
      <Seitenkopf beispiele={false} titel="Auswertungen" text="Gespeicherte Momentaufnahmen öffnen und vergleichen" />

      <ApiStatus anfrage={liste} />
      {loeschen.aktiv && <p role="status">Löscht …</p>}
      {loeschen.fehler && <p role="alert">{loeschen.fehler}</p>}
      {liste.daten?.length === 0 && <p>Keine gespeicherten Auswertungen.</p>}
      <Karte>
        <div className="card-head"><h2>Gespeicherte Auswertungen</h2><span className="row"><span className="lbl">{auswertungen.length} von 50</span><span className="tag">LF-18</span></span></div>
        <div className="table-wrap" tabIndex="0" role="region" aria-label="Gespeicherte Auswertungen, horizontal scrollbar">
          <table>
            <thead><tr><th /><th>Name</th><th>Wertpapier</th><th>Zeitraum</th><th className="num">Gesamt-Score</th><th>Aktion</th></tr></thead>
            <tbody>
              {auswertungen.map((x) => (
                <tr key={x.id}>
                  <td><input type="checkbox" aria-label={`${x.name} zum Vergleich markieren`} disabled={markiert.length === 2 && !markiert.includes(x.id)} checked={markiert.includes(x.id)} onChange={() => umschalten(x.id)} /></td>
                  <td><button className="table-link" onClick={() => setOffen(x.id)}>{x.name}</button></td><td>{x.ticker}</td><td className="lbl">{x.von} – {x.bis}</td>
                  <td className="num">{format(x.score, 'score', 1)}</td>
                  <td><button className="btn" disabled={loeschen.aktiv} onClick={() => entfernen(x)}>Löschen</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <span className="lbl">Zwei Auswertungen markieren, um sie zu vergleichen. Werte werden beim Speichern eingefroren.</span>
      </Karte>

      <ApiStatus anfrage={detail} />
      {detail.daten && (
        <Karte titel={detail.daten.name}>
          <p>{detail.daten.ticker} · {detail.daten.von} – {detail.daten.bis}</p>
          {ZEILEN.map(([titel, feld, stellen]) => (
            <p key={feld}>{titel} {format(detail.daten[feld], feld, stellen)}</p>
          ))}
          <button className="btn" onClick={() => setOffen(null)}>Schließen</button>
        </Karte>
      )}
      <ApiStatus anfrage={vergleich} />
      {a && b && (
        <Karte titel={`Vergleich: ${a.name} ↔ ${b.name}`} tag="LF-18">
          <div className="table-wrap" tabIndex="0" role="region" aria-label="Vergleich der Auswertungen, horizontal scrollbar">
            <table>
              <thead><tr><th>Kennzahl</th><th className="num">{a.name}</th><th className="num">{b.name}</th><th className="num">Differenz</th></tr></thead>
              <tbody>
                {ZEILEN.map(([titel, feld, stellen]) => (
                  <tr key={feld}>
                    <td>{titel}</td>
                    <td className="num">{format(a[feld], feld, stellen)}</td>
                    <td className="num">{format(b[feld], feld, stellen)}</td>
                    <td className="num"><b>{format(differenzen[feld], feld, stellen, true)}</b></td>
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
