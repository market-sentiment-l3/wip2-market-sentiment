import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Datenansicht } from '../components/Datenansicht.jsx';
import { Karte, Klasse, vorzeichen } from '../components/Bausteine.jsx';

async function laden() {
  const quelle = await import('../data/demoQuelle.js');
  return quelle.marktdaten();
}

export default function Marktdaten() {
  return (
    <Datenansicht titel="Marktdaten" laden={laden}
      text={() => 'Kursverlauf und Kursveränderung · Quelle Alpha Vantage'}>
      {(daten) => <Inhalt {...daten} />}
    </Datenansicht>
  );
}

function Inhalt({ kursverlauf, momentum, datenstand, korrelation }) {
  if (!kursverlauf.length) return <p role="status">Keine Kurse für diesen Zeitraum vorhanden.</p>;
  const veraenderung = kursverlauf.at(-1).index - 100;

  return (
    <>
      <div className="grid kpis">
        <Karte><span className="lbl">Kursveränderung im Zeitraum</span><div className="big" style={{ fontSize: 32, color: veraenderung < 0 ? 'var(--neg-ink)' : 'var(--pos-ink)' }}>{vorzeichen(veraenderung, 1)} %</div></Karte>
        <Karte><span className="lbl">Kurs-Score (Momentum)</span><div className="big" style={{ fontSize: 32 }}>{momentum} <span className="lbl" style={{ fontSize: 14 }}>/ 100</span></div><span className="lbl">±10 % Kursänderung = Extremwert</span></Karte>
        <Karte><span className="lbl">Datenstand</span><div><Klasse klasse={datenstand === 'aktuell' ? 'positiv' : 'negativ'}>{datenstand}</Klasse></div><span className="lbl">werktags 22:15 UTC</span></Karte>
      </div>

      <Karte titel="Kursverlauf (Index, Start = 100)" tag="LF-06">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={kursverlauf} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid stroke="#EEF1F5" vertical={false} />
            <XAxis dataKey="tag" tick={{ fontSize: 12 }} />
            <YAxis domain={['dataMin - 2', 'dataMax + 2']} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Line type="monotone" dataKey="index" name="Index" stroke="#1F5FA8" strokeWidth={3} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Karte>

      <Karte titel="Tagesveränderung in %" tag="Soll · LF-15">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={kursverlauf} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <XAxis dataKey="tag" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <ReferenceLine y={0} stroke="#D9DEE7" />
            <Tooltip />
            <Bar dataKey="aenderung" name="Änderung %">
              {kursverlauf.map((k) => <Cell key={k.tag} fill={k.aenderung >= 0 ? '#2E8B57' : '#C8473B'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Karte>

      <Karte titel="Korrelation Sentiment ↔ Kurs (Folgetag)" tag="Kann · LF-21" kann>
        <div className="row"><b style={{ fontSize: 22 }}>r = {korrelation.wert}</b><Klasse klasse="neutral">{korrelation.text}</Klasse></div>
        <span className="lbl">Korrelation bedeutet keine Ursache und keine Prognose.</span>
      </Karte>
    </>
  );
}
