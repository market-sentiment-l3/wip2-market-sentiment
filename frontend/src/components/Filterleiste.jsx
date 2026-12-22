import { useState } from 'react';
import { wertpapiere } from '../data/beispieldaten.js';

// Filter für Wertpapierart, Wertpapier und Zeitraum (LF-17).
export default function Filterleiste({ ticker, onTickerChange }) {
  const [tage, setTage] = useState(30);

  return (
    <div className="filterbar">
      <label className="lbl" htmlFor="f-art">Art</label>
      <select id="f-art" className="input">
        <option>Alle</option>
        <option>Aktie</option>
        <option>ETF</option>
        <option>Index</option>
      </select>

      <label className="lbl" htmlFor="f-wp">Wertpapier</label>
      <select id="f-wp" className="input" value={ticker} onChange={(e) => onTickerChange?.(e.target.value)}>
        {wertpapiere.map((w) => (
          <option key={w.ticker} value={w.ticker}>{w.ticker} – {w.name}</option>
        ))}
      </select>

      <div className="segment" role="group" aria-label="Zeitraum">
        {[7, 30, 90].map((t) => (
          <button key={t} className={t === tage ? 'active' : ''} onClick={() => setTage(t)}>
            {t} T
          </button>
        ))}
      </div>

      <input className="input" aria-label="Von" defaultValue="03.11.2026" style={{ width: 110 }} />
      <span className="lbl">–</span>
      <input className="input" aria-label="Bis" defaultValue="02.12.2026" style={{ width: 110 }} />
      <span className="tag" style={{ marginLeft: 'auto' }}>LF-17</span>
    </div>
  );
}
