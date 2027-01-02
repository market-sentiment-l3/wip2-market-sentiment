import { Bar, BarChart, CartesianGrid, Cell, Label, Legend, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Klasse, vorzeichen, zahl } from './Bausteine.jsx';

// Alle Diagramme an einer Stelle. Farben kommen aus styles.css und wechseln mit dem Farbmodus.
export const FARBEN = { positiv: 'var(--pos)', neutral: 'var(--neu)', negativ: 'var(--neg)' };

const rand = { top: 8, right: 8, left: -20, bottom: 0 };
const schrift = { fontSize: 12 };

// Drei Linien auf der Skala 0 bis 100. Die Strichart unterscheidet sie auch ohne Farbe.
export function Verlaufsdiagramm({ daten }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <LineChart data={daten} margin={rand}>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="tag" tick={schrift} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={schrift} />
        <ReferenceLine y={50} stroke="var(--muted)" strokeDasharray="4 4" />
        <Tooltip formatter={(wert) => zahl(wert)} />
        <Legend />
        <Line type="monotone" legendType="plainline" dataKey="gesamt" name="Gesamt" stroke="var(--accent)" strokeWidth={3} dot={daten.length === 1} />
        <Line type="monotone" legendType="plainline" dataKey="nachrichten" name="Nachrichten" stroke="var(--vergleich)" strokeWidth={2} strokeDasharray="2 4" dot={daten.length === 1} />
        <Line type="monotone" legendType="plainline" dataKey="kurse" name="Kurse" stroke="var(--warn-ink)" strokeWidth={2} strokeDasharray="8 4" dot={daten.length === 1} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// Ring mit Gesamtzahl in der Mitte und Anzahl je Klasse darunter. anzahl: { positiv, neutral, negativ }
export function Klassenring({ anzahl }) {
  const ring = Object.entries(anzahl).map(([name, value]) => ({ name, value }));
  const summe = ring.reduce((s, r) => s + r.value, 0);
  return (
    <>
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={ring} dataKey="value" nameKey="name" innerRadius={58} outerRadius={85} startAngle={90} endAngle={-270} stroke="var(--card)">
            {ring.map((r) => <Cell key={r.name} fill={FARBEN[r.name]} />)}
            <Label value={summe} position="center" className="ring-summe" />
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
      <ul className="liste">
        {ring.map((r) => (
          <li key={r.name} className="row between"><Klasse klasse={r.name} /><b>{r.value}</b></li>
        ))}
      </ul>
    </>
  );
}

// name nennt immer die Einheit, z. B. "Index" oder "Schlusskurs in USD".
export function Kursdiagramm({ daten, feld, name }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={daten} margin={rand}>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="tag" tick={schrift} />
        <YAxis domain={['auto', 'auto']} tick={schrift} />
        <Tooltip formatter={(wert) => zahl(wert, 2)} />
        <Line type="monotone" dataKey={feld} name={name} stroke="var(--accent)" strokeWidth={3} dot={daten.length === 1} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// Balken über und unter der Nulllinie, das Vorzeichen steht auch an Achse und Tooltip.
export function Tagesbalken({ daten }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={daten} margin={rand}>
        <XAxis dataKey="tag" tick={schrift} />
        <YAxis tick={schrift} tickFormatter={(wert) => vorzeichen(wert, 0)} />
        <Tooltip formatter={(wert) => `${vorzeichen(wert, 1)} %`} cursor={{ fill: 'var(--bg)' }} />
        <Bar dataKey="aenderung" name="Änderung">
          {daten.map((k) => <Cell key={k.tag} fill={k.aenderung >= 0 ? 'var(--pos)' : 'var(--neg)'} />)}
        </Bar>
        <ReferenceLine y={0} stroke="var(--muted)" />
      </BarChart>
    </ResponsiveContainer>
  );
}
