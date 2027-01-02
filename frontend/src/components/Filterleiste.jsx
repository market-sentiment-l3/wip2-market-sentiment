import { useFilter, zeitraeume } from '../FilterContext.jsx';
import { ApiStatus, Auswahl } from './Bausteine.jsx';

export default function Filterleiste({ beispiele = true }) {
  const { liste, einstellungen, art, setArt, ticker, setTicker, optionen, bereich, schnellwahl, datumSetzen, fehler } = useFilter();
  const { tage, von, bis } = bereich;

  return (
    <div className="filterbar">
      <ApiStatus anfrage={liste.daten ? einstellungen : liste} />
      <label className="lbl" htmlFor="f-art">Art</label>
      <select id="f-art" value={art} onChange={(e) => setArt(e.target.value)} className="input">
        <option>Alle</option>
        <option>Aktie</option>
        <option>ETF</option>
        <option>Index</option>
      </select>

      <label className="lbl" htmlFor="f-wp">Wertpapier</label>
      <select id="f-wp" className="input" value={ticker} disabled={!optionen.length}
        onChange={(e) => setTicker(e.target.value)}>
        {!optionen.length && <option value="">Keine passenden Wertpapiere</option>}
        {optionen.map((w) => (
          <option key={w.ticker} value={w.ticker}>{w.ticker} – {w.name}</option>
        ))}
      </select>

      <Auswahl label="Zeitraum" werte={zeitraeume} aktiv={tage} waehlen={schnellwahl} format={t => `${t} T`} />

      <input className="input" type="date" aria-label="Von" value={von} aria-invalid={!!fehler}
        onChange={(e) => datumSetzen('von', e.target.value)} />
      <span className="lbl">–</span>
      <input className="input" type="date" aria-label="Bis" value={bis} aria-invalid={!!fehler}
        onChange={(e) => datumSetzen('bis', e.target.value)} />
      {fehler && <span role="alert" className="neg">{fehler}</span>}
      {beispiele && <span className="lbl">Die Beispieldaten bleiben bis zur API-Anbindung unverändert.</span>}
    </div>
  );
}
