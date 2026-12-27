import { useFilter } from '../FilterContext.jsx';
import { useState } from 'react';
import { Karte, Klasse, Seitenkopf, Tabelle, klasseVonScore } from '../components/Bausteine.jsx';
import { wertpapiere } from '../data/beispieldaten.js';

const MAX = 20;

export default function Wertpapiere() {
  const [suche, setSuche] = useState('');
  const { standard: { liste }, umschalten, speicherFehler } = useFilter();
  const treffer = wertpapiere.filter((w) => `${w.ticker} ${w.name}`.toLowerCase().includes(suche.toLowerCase()));
  return (
    <>
      <Seitenkopf titel="Wertpapiere" text={`Wertpapiere suchen und die eigene Beobachtungsliste pflegen (max. ${MAX})`} />

      {speicherFehler && <p role="alert">Beobachtungsliste nur in dieser Sitzung verfügbar.</p>}
      <div className="grid cols">
        <Karte titel="Wertpapier suchen" tag="LF-02" className="span2">
          <input className="input" aria-label="Suche nach Ticker oder Name" placeholder="Ticker oder Name, z. B. SAP" value={suche} onChange={(e) => setSuche(e.target.value)} />
          <Tabelle label="Suchergebnisse für Wertpapiere">
            <table>
              <thead><tr><th>Ticker</th><th>Name</th><th>Art</th><th>Markt</th><th /></tr></thead>
              <tbody>
                {treffer.map((w) => (
                  <tr key={w.ticker}>
                    <td><b>{w.ticker}</b></td><td>{w.name}</td><td>{w.art}</td><td className="lbl">{w.markt}</td>
                    <td className="num">
                      <button className={`btn ${liste.includes(w.ticker) ? '' : 'primary'}`}
                        disabled={!liste.includes(w.ticker) && liste.length >= MAX}
                        aria-label={`${w.ticker} ${liste.includes(w.ticker) ? 'entfernen' : 'hinzufügen'}`}
                        onClick={() => umschalten(w.ticker)}>
                        {liste.includes(w.ticker) ? 'Entfernen' : '+ Hinzufügen'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Tabelle>
        </Karte>

        <Karte>
          <div className="card-head"><h2>Meine Beobachtungsliste</h2><span role="status" className="lbl">{liste.length} von {MAX}</span></div>
          {!liste.length && <p>Deine Beobachtungsliste ist leer.</p>}
          {liste.length >= MAX && <p>Die Liste ist voll. Entferne zuerst ein Wertpapier.</p>}
          {wertpapiere.filter((w) => liste.includes(w.ticker)).map((w) => (
            <div key={w.ticker} className="box row between" style={{ padding: '10px 12px' }}>
              <span><b>{w.ticker}</b> <span className="lbl">{w.art}</span></span>
              <span className="row">
                <Klasse klasse={klasseVonScore(w.score)}>{w.score}</Klasse>
                <Klasse klasse={w.datenstand === 'aktuell' ? 'positiv' : 'negativ'}>{w.datenstand}</Klasse>
              </span>
            </div>
          ))}
          <span className="lbl" style={{ fontSize: 12 }}>Datenstand (LF-10): „veraltet“, wenn der letzte Import länger als 16 Stunden zurückliegt.</span>
        </Karte>
      </div>
    </>
  );
}
