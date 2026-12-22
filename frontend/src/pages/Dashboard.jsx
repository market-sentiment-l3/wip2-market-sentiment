import { useCallback, useState } from 'react';
import { kennzahlen } from '../data/beispieldaten.js';
import { Link } from 'react-router-dom';
import { CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Datenansicht } from '../components/Datenansicht.jsx';
import { Karte, Klasse, vorzeichen } from '../components/Bausteine.jsx';

const FARBEN = { positiv: '#2E8B57', neutral: '#A7AFBD', negativ: '#C8473B' };

export default function Dashboard() {
  const [ticker, setTicker] = useState(kennzahlen.ticker);
  const laden = useCallback(async () => {
    const quelle = await import('../data/demoQuelle.js');
    return quelle.dashboard(ticker);
  }, [ticker]);
  return (
    <Datenansicht key={ticker} titel="Dashboard" laden={laden} ticker={ticker} onTickerChange={setTicker}
      text={({ kennzahlen: k }) => k.ticker + ' · ' + k.zeitraum}>
      {(daten) => <Inhalt {...daten} />}
    </Datenansicht>
  );
}

function Inhalt({ kennzahlen: k, verlauf, wertpapiere, nachrichten, speichern }) {
  const [aktiv, setAktiv] = useState(false);
  const [meldung, setMeldung] = useState('');
  async function sichern() {
    setAktiv(true);
    setMeldung('');
    try {
      setMeldung(await speichern());
    } catch {
      setMeldung('Speichern fehlgeschlagen. Bitte erneut versuchen.');
    } finally {
      setAktiv(false);
    }
  }

  const ring = Object.entries(k.anzahl).map(([name, value]) => ({ name, value }));
  return (
    <>
      <div className="row">
        <button className="btn primary" disabled={aktiv} onClick={sichern}>
          {aktiv ? 'Speichert …' : 'Auswertung speichern'}
        </button>
        {meldung && <span role="status">{meldung}</span>}
        <button className="btn">Export CSV</button>
        <button className="btn">Export PDF</button>
        <span className="tag kann">Kann · LF-24</span>
      </div>

      <div className="grid kpis">
        <Karte>
          <div className="card-head"><span className="lbl">Gesamt-Sentiment</span><span className="tag">LF-13/14</span></div>
          <div className="big">{k.gesamtScore}<span className="lbl" style={{ fontSize: 18 }}> / 100</span></div>
          <div className="scale"><span style={{ left: `${k.gesamtScore}%` }} /></div>
          <p className="lbl" style={{ fontSize: 12, lineHeight: 1.5 }}>
            0 = negativ · 50 = neutral · 100 = positiv<br />
            Nachrichten 80 % · Kurse 20 % · Halbwertszeit 7 Tage<br />
            Stand {k.stand}
          </p>
        </Karte>
        <Karte>
          <div className="card-head"><span className="lbl">Analysierte Meldungen</span><span className="tag">LF-16</span></div>
          <div className="big">{k.meldungen}</div>
          <p className="lbl">im Zeitraum {k.zeitraum}</p>
        </Karte>
        <Karte>
          <div className="card-head"><span className="lbl">Verteilung</span><span className="tag">LF-16</span></div>
          <div className="stack">
            {Object.entries(k.verteilung).map(([name, p]) => (
              <span key={name} style={{ width: `${p}%`, background: FARBEN[name] }} />
            ))}
          </div>
          <div className="row">
            {Object.entries(k.verteilung).map(([name, p]) => (
              <Klasse key={name} klasse={name}>{p} % {name}</Klasse>
            ))}
          </div>
        </Karte>
        <Karte>
          <div className="card-head"><span className="lbl">Stimmungstrend</span><span className="tag">LF-15/16</span></div>
          <div className="big" style={{ color: 'var(--pos-ink)' }}>
            {k.trend >= 0 ? '↑' : '↓'} {vorzeichen(k.trend, 1)}<span style={{ fontSize: 18, fontWeight: 500 }}> Pkt.</span>
          </div>
          <p className="lbl">Gesamt-Score Ende minus Anfang des Zeitraums</p>
        </Karte>
      </div>

      <div className="grid cols">
        <Karte titel="Sentiment-Verlauf" tag="LF-16" className="span2">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={verlauf} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="#EEF1F5" vertical={false} />
              <XAxis dataKey="tag" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <ReferenceLine y={50} stroke="#D9DEE7" strokeDasharray="4 4" />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="gesamt" name="Gesamt" stroke="#1F5FA8" strokeWidth={3} dot={false} />
              <Line type="monotone" dataKey="nachrichten" name="Nachrichten" stroke="#E08A2E" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="kurse" name="Kurse" stroke="#9FB0CC" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Karte>
        <Karte titel="Nachrichten-Stimmung" tag="LF-16">
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={ring} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} startAngle={90} endAngle={-270}>
                {ring.map((r) => <Cell key={r.name} fill={FARBEN[r.name]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="row">
            {ring.map((r) => <span key={r.name}><Klasse klasse={r.name} /> {r.value}</span>)}
          </div>
        </Karte>
      </div>

      <div className="grid cols">
        <Karte titel="Sentiment nach Wertpapier" tag="Soll · LF-19">
          {wertpapiere.map((w) => (
            <div key={w.ticker} style={{ display: 'grid', gridTemplateColumns: '56px 1fr 40px', gap: 10, alignItems: 'center', fontSize: 14 }}>
              <b>{w.ticker}</b>
              <span style={{ background: 'var(--line-soft)', borderRadius: 6, height: 14 }}>
                <span style={{ display: 'block', height: 14, borderRadius: 6, width: `${w.score}%`, background: w.score < 45 ? 'var(--neg)' : 'var(--accent)' }} />
              </span>
              <span style={{ textAlign: 'right' }}>{w.score}</span>
            </div>
          ))}
        </Karte>
        <Karte className="span2">
          <div className="card-head"><h2>Nachrichtenanalyse</h2><Link to="/nachrichten">Alle Nachrichten →</Link></div>
          {nachrichten.length === 0 && <p>Keine Demo-Nachrichten für {k.ticker} vorhanden.</p>}
          {nachrichten.slice(0, 5).map((n) => (
            <div key={n.id} className="row" style={{ flexWrap: 'nowrap', padding: '8px 0', borderBottom: '1px solid var(--line-soft)' }}>
              <Klasse klasse={n.klasse} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{n.titel}</div>
                <div className="lbl" style={{ fontSize: 12 }}>{n.quelle} · {n.zeit}</div>
              </div>
              <b style={{ fontSize: 14 }}>{vorzeichen(n.wert)}</b>
            </div>
          ))}
        </Karte>
      </div>

      <Karte titel="Datenquellen & Analyseweg" tag="Soll · LF-26">
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          {[
            ['1 · Nachrichten erfassen', 'Finnhub, RSS · 2× täglich'],
            ['2 · Bewerten', 'Loughran-McDonald-Lexikon · Version 1.0'],
            ['3 · Zu Score verdichten', '0–100 · Halbwertszeit 7 Tage'],
            ['4 · Mit Kursen kombinieren', 'Alpha Vantage · 80 % News / 20 % Kurs'],
          ].map(([titel, text]) => (
            <div key={titel} className="box"><b style={{ fontSize: 14 }}>{titel}</b><p className="lbl" style={{ marginTop: 6 }}>{text}</p></div>
          ))}
        </div>
        <Link to="/analyse" style={{ fontSize: 14 }}>Mehr zur Methodik →</Link>
      </Karte>
    </>
  );
}
