import { useFilter, zeitraeume } from '../FilterContext.jsx';

import { ApiStatus } from './Bausteine.jsx';

export default function Filterleiste() {
  const { liste, einstellungen, art, setArt, ticker, setTicker, optionen, bereich, schnellwahl, datumSetzen, fehler } = useFilter();
  const { tage, von, bis } = bereich;

  return (
    <div className="filterbar">
      <ApiStatus anfrage={liste} />
      <ApiStatus anfrage={einstellungen} />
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

      <div className="segment" role="group" aria-label="Zeitraum">
        {zeitraeume.map((t) => (
          <button key={t} className={t === tage ? 'active' : ''} aria-pressed={t === tage} onClick={() => schnellwahl(t)}>
            {t} T
          </button>
        ))}
      </div>

      <input className="input" type="date" aria-label="Von" value={von} aria-invalid={!!fehler}
        onChange={(e) => datumSetzen('von', e.target.value)} />
      <span className="lbl">–</span>
      <input className="input" type="date" aria-label="Bis" value={bis} aria-invalid={!!fehler}
        onChange={(e) => datumSetzen('bis', e.target.value)} />
      {fehler && <span role="alert" style={{ color: 'var(--neg-ink)' }}>{fehler}</span>}
      <span className="lbl">Die Beispieldaten bleiben bis zur API-Anbindung unverändert.</span>
      <span className="tag" style={{ marginLeft: 'auto' }}>LF-17</span>
    </div>
  );
}
