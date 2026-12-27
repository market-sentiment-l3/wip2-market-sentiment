import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Datenansicht, Testhinweis } from '../components/Datenansicht.jsx';
import { ApiStatus, Karte, Klasse, vorzeichen } from '../components/Bausteine.jsx';
import { datum, zeit } from '../lib/dashboard.js';
import { useApi } from '../useApi.js';

export default function Marktdaten() {
  return (
    <Datenansicht titel="Marktdaten">
      {pfade => <Inhalt key={pfade.kurse} pfad={pfade.kurse} />}
    </Datenansicht>
  );
}

function Inhalt({ pfad }) {
  const kurse = useApi(pfad);
  const daten = kurse.daten;
  if (!daten) return <ApiStatus anfrage={kurse} />;
  const { kursverlauf, momentum, aenderung: veraenderung } = daten;
  if (!kursverlauf.length) return <p role="status">Keine Kurse für diesen Zeitraum vorhanden.</p>;
  const datenstand = daten.aktualitaet.status;

  return (
    <>
      <Testhinweis daten={daten} />
      <p>Quelle {daten.quelle} · {daten.waehrung}</p>
      <div className="grid kpis">
        <Karte><span className="lbl">Kursveränderung im Zeitraum</span><div className="big" style={{ fontSize: 32, color: veraenderung < 0 ? 'var(--neg-ink)' : 'var(--pos-ink)' }}>{veraenderung == null ? '–' : vorzeichen(veraenderung, 1) + ' %'}</div></Karte>
        <Karte><span className="lbl">Kurs-Score (Momentum)</span><div className="big" style={{ fontSize: 32 }}>{momentum ?? '–'} <span className="lbl" style={{ fontSize: 14 }}>/ 100</span></div><span className="lbl">±10 % Kursänderung = Extremwert</span></Karte>
        <Karte><span className="lbl">Datenstand</span><div><Klasse klasse={datenstand === 'aktuell' ? 'positiv' : 'negativ'}>{datenstand}</Klasse></div><span className="lbl">Letzter Import {zeit(daten.aktualitaet.letzter_import)}</span></Karte>
      </div>

      <Karte titel="Kursverlauf" tag="LF-06">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={kursverlauf} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid stroke="#EEF1F5" vertical={false} />
            <XAxis dataKey="tag" tickFormatter={datum} tick={{ fontSize: 12 }} />
            <YAxis domain={['dataMin - 2', 'dataMax + 2']} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Line type="monotone" dataKey="schlusskurs" name={'Schlusskurs in ' + daten.waehrung} stroke="#1F5FA8" strokeWidth={3} dot={kursverlauf.length === 1} />
          </LineChart>
        </ResponsiveContainer>
      </Karte>

      <Karte titel="Tagesveränderung in %" tag="Soll · LF-15">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={kursverlauf} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <XAxis dataKey="tag" tickFormatter={datum} tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <ReferenceLine y={0} stroke="#D9DEE7" />
            <Tooltip />
            <Bar dataKey="aenderung" name="Änderung %">
              {kursverlauf.map((k) => <Cell key={k.tag} fill={k.aenderung >= 0 ? 'var(--pos)' : 'var(--neg)'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Karte>

    </>
  );
}
