import { useFilter } from '../FilterContext.jsx';
import { useState } from 'react';
import { Karte, Seitenkopf, ApiStatus } from '../components/Bausteine.jsx';
import { useApi } from '../useApi.js';

const MAX = 20;

export default function Wertpapiere() {
  const [suche, setSuche] = useState('');
  const { beobachtet, liste, umschalten, aktion } = useFilter();
  const sucheApi = useApi('wertpapiere?' + new URLSearchParams({ suche: suche.trim() }));
  const treffer = sucheApi.daten ?? [];
  const enthalten = w => beobachtet.some(x => x.wertpapier_id === w.wertpapier_id);
  return (
    <>
      <Seitenkopf beispiele={false} titel="Wertpapiere" text={`Wertpapiere suchen und die eigene Beobachtungsliste pflegen (max. ${MAX})`} />

      <ApiStatus anfrage={liste} />
      {aktion.fehler && <p role="alert" className="error">{aktion.fehler}</p>}
      {aktion.aktiv && <p role="status">Liste wird aktualisiert …</p>}
      <div className="grid cols">
        <Karte titel="Wertpapier suchen" tag="LF-02" className="span2">
          <input className="input" aria-label="Suche nach Ticker oder Name" placeholder="Ticker oder Name, z. B. SAP" value={suche} onChange={(e) => setSuche(e.target.value)} />
          <ApiStatus anfrage={sucheApi} />
          {sucheApi.daten?.length === 0 && <p>Keine Treffer.</p>}
          <div className="table-wrap" tabIndex="0" role="region" aria-label="Suchergebnisse für Wertpapiere, horizontal scrollbar">
            <table>
              <thead><tr><th>Ticker</th><th>Name</th><th>Art</th><th>Markt</th><th /></tr></thead>
              <tbody>
                {treffer.map((w) => (
                  <tr key={w.ticker}>
                    <td><b>{w.ticker}</b></td><td>{w.name}</td><td>{w.typ}</td><td className="lbl">{w.markt}</td>
                    <td className="num">
                      <button className={`btn ${enthalten(w) ? '' : 'primary'}`} disabled={!liste.daten || aktion.aktiv} onClick={() => umschalten(w.wertpapier_id, enthalten(w))}>
                        {enthalten(w) ? 'Entfernen' : '+ Hinzufügen'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Karte>

        <Karte>
          <div className="card-head"><h2>Meine Beobachtungsliste</h2><span className="lbl">{beobachtet.length} von {MAX}</span></div>
          {beobachtet.map((w) => (
            <div key={w.ticker} className="box row between" style={{ padding: '10px 12px' }}>
              <span><b>{w.ticker}</b> <span className="lbl">{w.typ}</span></span>
              <button className="btn" disabled={aktion.aktiv} onClick={() => umschalten(w.wertpapier_id, true)}>Entfernen</button>
            </div>
          ))}
          {liste.daten?.length === 0 && <p>Deine Beobachtungsliste ist leer.</p>}
        </Karte>
      </div>
    </>
  );
}
