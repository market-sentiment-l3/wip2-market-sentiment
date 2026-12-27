import { useState } from 'react';
import { ApiStatus, Karte, Seitenkopf, Tabelle, datumText, vorzeichen, zahl } from '../components/Bausteine.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../useApi.js';

const MAX_VERGLEICH = 2;

// Titel, Feld, Nachkommastellen, Einheit der Werte, Einheit der Differenz, Faktor (Anteile kommen als 0 bis 1)
const ZEILEN = [
  ['Gesamt-Score', 'score', 1, '', ' Punkte', 1],
  ['Analysierte Meldungen', 'meldungen', 0, '', '', 1],
  ['Anteil positiv', 'positiv', 0, ' %', ' Prozentpunkte', 100],
  ['Anteil negativ', 'negativ', 0, ' %', ' Prozentpunkte', 100],
  ['Stimmungstrend', 'trend', 1, ' Punkte', ' Punkte', 1],
];

const wertText = (x, [, feld, stellen, einheit, , faktor]) =>
  (x[feld] == null ? '–' : zahl(x[feld] * faktor, stellen) + einheit);
const zeitraum = (x) => `${datumText(x.von)} – ${datumText(x.bis)}`;

// LF-18: gespeicherte Auswertungen öffnen, löschen und zwei davon vergleichen.
export default function Auswertungen() {
  const [markiert, setMarkiert] = useState([]);
  const [offen, setOffen] = useState(null);
  const [loeschen, setLoeschen] = useState({});
  const liste = useApi('auswertungen');
  const detail = useApi(offen && 'auswertungen/' + offen);
  const voll = markiert.length === MAX_VERGLEICH;
  const vergleich = useApi(voll ? 'auswertungen/vergleich?ids=' + markiert.join(',') : null);

  const umschalten = (id) =>
    setMarkiert((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : alt.length < MAX_VERGLEICH ? [...alt, id] : alt));

  async function entfernen(x) {
    if (!window.confirm(`Auswertung „${x.name}“ löschen?`)) return;
    setLoeschen({ aktiv: true });
    try {
      await api('auswertungen/' + x.id, { method: 'DELETE' });
      setMarkiert((alt) => alt.filter((id) => id !== x.id));
      setOffen((alt) => (alt === x.id ? null : alt));
      setLoeschen({});
      liste.neu();
    } catch (error) {
      setLoeschen({ fehler: error.message });
    }
  }

  return (
    <>
      <Seitenkopf beispiele={false} titel="Auswertungen" text="Gespeicherte Momentaufnahmen öffnen und vergleichen. Die Werte ändern sich nach dem Speichern nicht mehr." />

      {loeschen.fehler && <p role="alert" className="error">{loeschen.fehler}</p>}
      <Karte>
        <div className="card-head"><h2>Gespeicherte Auswertungen</h2>{liste.daten && <span className="lbl">{liste.daten.length} von 50</span>}</div>
        <ApiStatus anfrage={liste} />
        {liste.daten?.length === 0 && <p>Keine gespeicherten Auswertungen.</p>}
        {!!liste.daten?.length && (
          <>
            <Tabelle label="Gespeicherte Auswertungen">
              <table>
                <thead><tr><th>Vergleich</th><th>Name</th><th className="breit">Wertpapier</th><th className="breit">Zeitraum</th><th className="num">Score</th><th className="num">Aktion</th></tr></thead>
                <tbody>
                  {liste.daten.map((x) => (
                    <tr key={x.id} className={offen === x.id ? 'aktiv' : undefined}>
                      <td><input type="checkbox" aria-label={`${x.name} zum Vergleich markieren`} checked={markiert.includes(x.id)} disabled={voll && !markiert.includes(x.id)} onChange={() => umschalten(x.id)} /></td>
                      <td>
                        <button type="button" className="table-link" aria-pressed={offen === x.id} onClick={() => setOffen(x.id)}>{x.name}</button>
                        <div className="lbl schmal">{x.ticker} · {zeitraum(x)}</div>
                      </td>
                      <td className="breit">{x.ticker}</td><td className="lbl breit">{zeitraum(x)}</td>
                      <td className="num">{wertText(x, ZEILEN[0])}</td>
                      <td className="num"><button type="button" className="btn" aria-label={`${x.name} löschen`} disabled={loeschen.aktiv} onClick={() => entfernen(x)}>Löschen</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Tabelle>
            <span role="status">
              <b>{markiert.length} von {MAX_VERGLEICH} ausgewählt.</b>{' '}
              {voll ? 'Entferne eine Auswahl, um eine andere Auswertung zu vergleichen.' : 'Wähle zwei Auswertungen zum Vergleich.'}
            </span>
          </>
        )}
      </Karte>

      {offen && (
        <Karte titel={detail.daten?.name ?? 'Auswertung'}>
          <ApiStatus anfrage={detail} />
          {detail.daten && (
            <>
              <span className="lbl">{detail.daten.ticker} · {zeitraum(detail.daten)}</span>
              <ul className="liste">
                {ZEILEN.map((zeile) => (
                  <li key={zeile[1]} className="row between"><span>{zeile[0]}</span><b>{wertText(detail.daten, zeile)}</b></li>
                ))}
                <li className="row between"><span>Verfahrensversion</span><b>{detail.daten.verfahren_version}</b></li>
              </ul>
            </>
          )}
          <button type="button" className="btn" onClick={() => setOffen(null)}>Schließen</button>
        </Karte>
      )}

      <ApiStatus anfrage={vergleich} />
      {vergleich.daten && <Vergleich {...vergleich.daten} />}
    </>
  );
}

// differenzen kommt vom Server und ist immer b minus a.
function Vergleich({ a, b, differenzen }) {
  return (
    <Karte titel={`Vergleich: ${a.name} ↔ ${b.name}`}>
      <Tabelle label="Vergleich der Auswertungen">
        <table className="vergleich">
          <thead><tr><th>Kennzahl</th><th className="num">{a.name}</th><th className="num">{b.name}</th><th className="num">Differenz</th></tr></thead>
          <tbody>
            {ZEILEN.map((zeile) => {
              const [titel, feld, stellen, , einheit, faktor] = zeile;
              const d = differenzen[feld];
              return (
                <tr key={feld}>
                  <td>{titel}</td>
                  <td className="num" data-label={a.name}>{wertText(a, zeile)}</td>
                  <td className="num" data-label={b.name}>{wertText(b, zeile)}</td>
                  <td className="num" data-label="Differenz"><b>{d == null ? '–' : vorzeichen(d * faktor, stellen) + einheit}</b></td>
                </tr>
              );
            })}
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
  );
}
