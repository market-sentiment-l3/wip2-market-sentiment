import { useBenutzer } from '../BenutzerContext.jsx';
import { useFilter, zeitraeume } from '../FilterContext.jsx';
import { useState } from 'react';
import { Karte, Klasse, Seitenkopf } from '../components/Bausteine.jsx';
import { regeln } from '../data/beispieldaten.js';

export default function Einstellungen() {
  const { standard, setStandard, beobachtet, speicherFehler } = useFilter();
  const { name, profil } = useBenutzer();
  const [tage, setTage] = useState(standard.tage);
  const [ticker, setTicker] = useState(standard.ticker);
  const [gespeichert, setGespeichert] = useState(false);

  return (
    <>
      <Seitenkopf titel="Einstellungen" text="Voreinstellungen gelten ab dem nächsten Start in diesem Browser" />

      <div className="grid cols">
        <Karte titel="Persönliche Voreinstellungen" tag="LF-03">
          <span className="lbl">Standard-Zeitraum</span>
          <div className="segment" role="group" aria-label="Standard-Zeitraum" style={{ alignSelf: 'flex-start' }}>
            {zeitraeume.map((t) => (
              <button key={t} className={t === tage ? 'active' : ''} aria-pressed={t === tage} onClick={() => { setTage(t); setGespeichert(false); }}>{t} Tage</button>
            ))}
          </div>
          <label className="lbl" htmlFor="stdwp">Standard-Wertpapier (aus Beobachtungsliste)</label>
          <select id="stdwp" className="input" value={ticker} disabled={!beobachtet.length}
            onChange={(e) => { setTicker(e.target.value); setGespeichert(false); }}>
            {!beobachtet.length && <option value="">Beobachtungsliste leer</option>}
            {beobachtet.map((w) => <option key={w.ticker} value={w.ticker}>{w.ticker} – {w.name}</option>)}
          </select>
          <div className="row">
            <button className="btn primary" onClick={() => { setStandard({ ...standard, tage, ticker }); setGespeichert(true); }}>Speichern</button>
            {gespeichert && <span className="lbl">{speicherFehler ? 'Speichern im Browser nicht möglich' : 'Gespeichert'}</span>}
          </div>
        </Karte>

        <Karte titel="Schwellenwert-Benachrichtigungen" tag="Kann · LF-23" kann>
          {regeln.map((r) => (
            <div key={r.id} className="box row between" style={{ padding: '10px 12px', fontSize: 14 }}>
              <span>{r.text}</span>
              <Klasse klasse={r.zustand === 'ausgelöst' ? 'negativ' : 'neutral'}>{r.zustand}</Klasse>
            </div>
          ))}
          <span className="lbl" style={{ fontSize: 12 }}>Zustellung nur in der Anwendung. Anlegen und Löschen von Regeln folgt, falls die Kann-Anforderung umgesetzt wird.</span>
        </Karte>

        <Karte titel="Konto">
          <p style={{ fontSize: 14, lineHeight: 1.7 }}>{name}{profil?.rolle === 'admin' && ' (Admin)'}<br /><span className="lbl">Angemeldet mit Microsoft</span></p>
        </Karte>
      </div>
    </>
  );
}
