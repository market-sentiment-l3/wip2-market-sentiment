import { useState } from 'react';
import { useFilter } from '../FilterContext.jsx';
import { ApiStatus, Auswahl, Karte, Seitenkopf, Tabelle } from '../components/Bausteine.jsx';
import { useApi } from '../useApi.js';

const MAX = 20;
const ARTEN = ['Alle', 'Aktie', 'ETF', 'Index'];

export default function Wertpapiere() {
  const [suche, setSuche] = useState('');
  const [art, setArt] = useState('Alle');
  const { beobachtet, liste, umschalten, aktion } = useFilter();
  const parameter = new URLSearchParams({ suche: suche.trim() });
  if (art !== 'Alle') parameter.set('typ', art);
  const treffer = useApi('wertpapiere?' + parameter);
  const voll = beobachtet.length >= MAX;
  const istEnthalten = (w) => beobachtet.some((x) => x.wertpapier_id === w.wertpapier_id);

  return (
    <>
      <Seitenkopf beispiele={false} titel="Wertpapiere" text={`Wertpapiere suchen und die eigene Beobachtungsliste pflegen (max. ${MAX})`} />

      {aktion.fehler && <p role="alert" className="error">{aktion.fehler}</p>}
      <div className="grid cols">
        <Karte titel="Wertpapier suchen" className="span2">
          <div className="row">
            <input className="input suche" aria-label="Suche nach Ticker oder Name" placeholder="Ticker oder Name, z. B. SAP" value={suche} onChange={(e) => setSuche(e.target.value)} />
            <Auswahl label="Art" werte={ARTEN} aktiv={art} waehlen={setArt} />
          </div>
          {voll && <p className="notice" role="status">Die Liste ist mit {MAX} Wertpapieren voll. Entferne zuerst eines, um ein neues hinzuzufügen.</p>}
          <ApiStatus anfrage={treffer} />
          {treffer.daten?.length === 0 && <p role="status">Kein Wertpapier gefunden.</p>}
          {!!treffer.daten?.length && (
            <Tabelle label="Suchergebnisse für Wertpapiere">
              <table>
                <thead><tr><th>Wertpapier</th><th className="breit">Art</th><th className="breit">Markt</th><th className="num">Beobachtungsliste</th></tr></thead>
                <tbody>
                  {treffer.daten.map((w) => {
                    const enthalten = istEnthalten(w);
                    return (
                      <tr key={w.wertpapier_id}>
                        <td><b>{w.ticker}</b><div className="lbl">{w.name}</div></td>
                        <td className="breit">{w.typ}</td><td className="lbl breit">{w.markt}</td>
                        <td className="num">
                          <button type="button" className={`btn ${enthalten ? '' : 'primary'}`}
                            disabled={!liste.daten || aktion.aktiv || (!enthalten && voll)}
                            aria-label={`${w.ticker} ${enthalten ? 'entfernen' : 'hinzufügen'}`}
                            onClick={() => umschalten(w.wertpapier_id, enthalten)}>
                            {enthalten ? 'Entfernen' : '+ Hinzufügen'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Tabelle>
          )}
        </Karte>

        <Karte>
          <div className="card-head">
            <h2>Meine Beobachtungsliste</h2>
            {liste.daten && <span role="status" className="lbl">{beobachtet.length} von {MAX}</span>}
          </div>
          <ApiStatus anfrage={liste} />
          {liste.daten?.length === 0 && <p>Deine Beobachtungsliste ist leer.</p>}
          {beobachtet.map((w) => (
            <div key={w.wertpapier_id} className="box row between">
              <span><b>{w.ticker}</b> <span className="lbl">{w.name}</span></span>
              <span className="lbl">{w.typ}</span>
            </div>
          ))}
        </Karte>
      </div>
    </>
  );
}
