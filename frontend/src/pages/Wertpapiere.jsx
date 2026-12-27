import { useState } from 'react';
import { useFilter } from '../FilterContext.jsx';
import { Auswahl, Karte, Klasse, Seitenkopf, Tabelle, klasseVonScore } from '../components/Bausteine.jsx';
import { wertpapiere } from '../data/beispieldaten.js';

const MAX = 20;
const ARTEN = ['Alle', 'Aktie', 'ETF', 'Index'];

export default function Wertpapiere() {
  const [suche, setSuche] = useState('');
  const [art, setArt] = useState('Alle');
  const { standard: { liste }, beobachtet, umschalten, speicherFehler } = useFilter();
  const voll = liste.length >= MAX;
  const treffer = wertpapiere.filter((w) => (art === 'Alle' || w.art === art)
    && `${w.ticker} ${w.name}`.toLowerCase().includes(suche.trim().toLowerCase()));

  return (
    <>
      <Seitenkopf titel="Wertpapiere" text={`Wertpapiere suchen und die eigene Beobachtungsliste pflegen (max. ${MAX})`} />

      {speicherFehler && <p role="alert">Beobachtungsliste nur in dieser Sitzung verfügbar.</p>}
      <div className="grid cols">
        <Karte titel="Wertpapier suchen" className="span2">
          <div className="row">
            <input className="input suche" aria-label="Suche nach Ticker oder Name" placeholder="Ticker oder Name, z. B. SAP" value={suche} onChange={(e) => setSuche(e.target.value)} />
            <Auswahl label="Art" werte={ARTEN} aktiv={art} waehlen={setArt} />
          </div>
          {voll && <p className="notice" role="status">Die Liste ist mit {MAX} Wertpapieren voll. Entferne zuerst eines, um ein neues hinzuzufügen.</p>}
          {!treffer.length && <p role="status">Kein Wertpapier gefunden.</p>}
          {!!treffer.length && (
            <Tabelle label="Suchergebnisse für Wertpapiere">
              <table>
                <thead><tr><th>Wertpapier</th><th className="breit">Art</th><th className="breit">Markt</th><th className="num">Beobachtungsliste</th></tr></thead>
                <tbody>
                  {treffer.map((w) => {
                    const enthalten = liste.includes(w.ticker);
                    return (
                      <tr key={w.ticker}>
                        <td><b>{w.ticker}</b><div className="lbl">{w.name}</div></td>
                        <td className="breit">{w.art}</td><td className="lbl breit">{w.markt}</td>
                        <td className="num">
                          <button type="button" className={`btn ${enthalten ? '' : 'primary'}`} disabled={!enthalten && voll}
                            aria-label={`${w.ticker} ${enthalten ? 'entfernen' : 'hinzufügen'}`} onClick={() => umschalten(w.ticker)}>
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
          <div className="card-head"><h2>Meine Beobachtungsliste</h2><span role="status" className="lbl">{liste.length} von {MAX}</span></div>
          {!beobachtet.length && <p>Deine Beobachtungsliste ist leer.</p>}
          {beobachtet.map((w) => (
            <div key={w.ticker} className="box row between">
              <span><b>{w.ticker}</b> <span className="lbl">{w.art}</span></span>
              <span className="row">
                <Klasse klasse={klasseVonScore(w.score)}>Score {w.score}</Klasse>
                <span className={w.datenstand === 'aktuell' ? 'lbl' : 'pill hinweis'}>{w.datenstand}</span>
              </span>
            </div>
          ))}
          <span className="lbl">„veraltet“ heißt: Der letzte Import liegt länger als 16 Stunden zurück.</span>
        </Karte>
      </div>
    </>
  );
}
