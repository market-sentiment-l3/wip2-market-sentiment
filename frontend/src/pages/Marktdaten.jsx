import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Filterleiste from '../components/Filterleiste.jsx';
import { Karte, Klasse, Seitenkopf, vorzeichen, zahl } from '../components/Bausteine.jsx';
import { kursverlauf } from '../data/beispieldaten.js';

export default function Marktdaten() {
  const letzter = kursverlauf.at(-1);
  const veraenderung = letzter.index - 100;

  return (
    <>
      <Seitenkopf titel="Marktdaten" text="Kursverlauf und Kursveränderung · Quelle Alpha Vantage" />
      <Filterleiste />

      <div className="grid kpis">
        <Karte titel="Schlusskurs">
          <p className="lbl">Für den Beispielindex sind kein Schlusskurs und keine Währung verfügbar.</p>
        </Karte>
        <Karte><span className="lbl">Kursveränderung im Zeitraum</span><div className="big" style={{ fontSize: 32, color: 'var(--pos-ink)' }}>{vorzeichen(veraenderung, 1)} %</div></Karte>
        <Karte><span className="lbl">Kurs-Score (Momentum)</span><div className="big" style={{ fontSize: 32 }}>84 <span className="lbl" style={{ fontSize: 14 }}>/ 100</span></div><span className="lbl">±10 % Kursänderung = Extremwert</span></Karte>
        <Karte><span className="lbl">Datenstand</span><div><Klasse klasse="positiv">aktuell</Klasse></div><span className="lbl">werktags 22:15 UTC</span></Karte>
      </div>

      <Karte titel="Kursverlauf (Index, Start = 100)" tag="LF-06">
        <p className="lbl">Indexstand {zahl(letzter.index, 2)} Punkte</p>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={kursverlauf} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="tag" tick={{ fontSize: 12 }} />
            <YAxis domain={['dataMin - 2', 'dataMax + 2']} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Line type="monotone" dataKey="index" name="Index" stroke="var(--accent)" strokeWidth={3} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Karte>

      <Karte titel="Tagesveränderung in %" tag="Soll · LF-15">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={kursverlauf} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <XAxis dataKey="tag" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <ReferenceLine y={0} stroke="var(--muted)" />
            <Tooltip />
            <Bar dataKey="aenderung" name="Änderung %">
              {kursverlauf.map((k) => <Cell key={k.tag} fill={k.aenderung >= 0 ? 'var(--pos)' : 'var(--neg)'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="lbl">Letzter Handelstag {vorzeichen(letzter.aenderung, 1)} %</p>
      </Karte>

      <Karte titel="Korrelation Sentiment ↔ Kurs (Folgetag)" tag="Kann · LF-21" kann>
        <div className="row"><b style={{ fontSize: 22 }}>r = 0,31</b><Klasse klasse="neutral">mittel · 21 Wertepaare</Klasse></div>
        <span className="lbl">Korrelation bedeutet keine Ursache und keine Prognose.</span>
      </Karte>
    </>
  );
}
