import { Kursdiagramm, Tagesbalken } from '../components/Diagramme.jsx';
import { Datenansicht, Testhinweis } from '../components/Datenansicht.jsx';
import { ApiStatus, Karte, Klasse, vorzeichen } from '../components/Bausteine.jsx';
import { zeit } from '../lib/dashboard.js';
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

      <Karte titel="Kursverlauf">
        <Kursdiagramm daten={kursverlauf} feld="schlusskurs" name={'Schlusskurs in ' + daten.waehrung} />
      </Karte>
      <Karte titel="Tagesveränderung in %" tag="Optional">
        <Tagesbalken daten={kursverlauf} />
      </Karte>
    </>
  );
}
