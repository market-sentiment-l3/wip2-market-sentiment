import { Link } from 'react-router-dom';
import { CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Filterleiste from '../components/Filterleiste.jsx';
import { Karte, Klasse, Seitenkopf, vorzeichen, klasseVonScore } from '../components/Bausteine.jsx';
import { kennzahlen, nachrichten, verlauf, wertpapiere } from '../data/beispieldaten.js';

const FARBEN = { positiv: 'var(--pos)', neutral: 'var(--neu)', negativ: 'var(--neg)' };

export default function Dashboard() {
  const k = kennzahlen;
  const ring = Object.entries(k.anzahl).map(([name, value]) => ({ name, value }));

  return (
    <>
      <Seitenkopf titel="Dashboard" text={`${k.ticker} · ${k.zeitraum} · Stand ${k.stand}`} />
      <Filterleiste />

      <div className="row">
        <button className="btn primary">Auswertung speichern</button>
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
            Nachrichten 80 % · Kurse 20 % · Halbwertszeit 7 Tage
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
          <div className="big" style={{ color: k.trend < 0 ? 'var(--neg-ink)' : 'var(--pos-ink)' }}>
            {k.trend >= 0 ? '↑' : '↓'} {vorzeichen(k.trend, 1)}<span style={{ fontSize: 18, fontWeight: 500 }}> Pkt.</span>
          </div>
          <p className="lbl">Gesamt-Score Ende minus Anfang des Zeitraums</p>
        </Karte>
      </div>

      <div className="grid cols">
        <Karte titel="Sentiment-Verlauf" tag="LF-16" className="span2">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={verlauf} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="tag" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <ReferenceLine y={50} stroke="var(--line)" strokeDasharray="4 4" />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="gesamt" name="Gesamt" stroke="var(--accent)" strokeWidth={3} dot={false} />
              <Line type="monotone" dataKey="nachrichten" name="Nachrichten" strokeDasharray="2 4" stroke="var(--warn-ink)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="kurse" name="Kurse" strokeDasharray="8 4" stroke="var(--vergleich)" strokeWidth={2} dot={false} />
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
                <span style={{ display: 'block', height: 14, borderRadius: 6, width: `${w.score}%`, background: FARBEN[klasseVonScore(w.score)] }} />
              </span>
              <span style={{ textAlign: 'right' }}>{w.score}</span>
            </div>
          ))}
        </Karte>
        <Karte className="span2">
          <div className="card-head"><h2>Nachrichtenanalyse</h2><Link to="/nachrichten">Alle Nachrichten →</Link></div>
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
