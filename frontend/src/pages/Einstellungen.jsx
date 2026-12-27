import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBenutzer } from '../BenutzerContext.jsx';
import { useFilter, zeitraeume } from '../FilterContext.jsx';
import { Auswahl, Karte, Klasse, Seitenkopf } from '../components/Bausteine.jsx';
import { regeln } from '../data/beispieldaten.js';
import { abmeldeAdresse } from '../lib/anmeldung.js';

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
        <Karte titel="Startwerte">
          <p className="lbl">Speicherort: dieser Browser auf diesem Gerät.</p>
          <span className="lbl">Standard-Zeitraum</span>
          <Auswahl label="Standard-Zeitraum" werte={zeitraeume} aktiv={tage} waehlen={t => { setTage(t); setGespeichert(false); }} format={t => `${t} Tage`} />
          <label className="lbl" htmlFor="stdwp">Standard-Wertpapier (aus Beobachtungsliste)</label>
          <select id="stdwp" className="input" value={ticker} disabled={!beobachtet.length}
            onChange={(e) => { setTicker(e.target.value); setGespeichert(false); }}>
            {!beobachtet.length && <option value="">Beobachtungsliste leer</option>}
            {beobachtet.map((w) => <option key={w.ticker} value={w.ticker}>{w.ticker} – {w.name}</option>)}
          </select>
          {!beobachtet.length && <p>Füge zuerst auf der Seite <Link to="/wertpapiere">Wertpapiere</Link> einen Wert hinzu.</p>}
          <div className="row">
            <button className="btn primary" onClick={() => { setStandard({ ...standard, tage, ticker }); setGespeichert(true); }}>Speichern</button>
            {gespeichert && <span role="status" className={speicherFehler ? 'neg' : 'pos'}>{speicherFehler ? 'Speichern im Browser nicht möglich' : '✓ Gespeichert'}</span>}
          </div>
        </Karte>

        <Karte titel="Schwellenwert-Benachrichtigungen" tag="Optional">
          {regeln.map((r) => (
            <div key={r.id} className="box row between">
              <span>{r.text}</span>
              <Klasse klasse={r.zustand === 'ausgelöst' ? 'negativ' : 'neutral'}>{r.zustand}</Klasse>
            </div>
          ))}
          <span className="lbl">Beispiele. Eigene Regeln lassen sich noch nicht anlegen.</span>
        </Karte>

        <Karte titel="Konto">
          <p><b>{name}</b>{profil?.rolle === 'admin' && ' (Admin)'}</p>
          <span className="lbl">Angemeldet mit Microsoft</span>
          <a href={abmeldeAdresse} className="btn">Abmelden</a>
        </Karte>
      </div>
    </>
  );
}
