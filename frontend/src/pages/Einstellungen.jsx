import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBenutzer } from '../BenutzerContext.jsx';
import { useFilter, zeitraeume } from '../FilterContext.jsx';
import { ApiStatus, Auswahl, Karte, Seitenkopf } from '../components/Bausteine.jsx';
import { abmeldeAdresse } from '../lib/anmeldung.js';

export default function Einstellungen() {
  const { standard, liste, einstellungen } = useFilter();
  const { name, profil } = useBenutzer();

  return (
    <>
      <Seitenkopf beispiele={false} titel="Einstellungen" text="Voreinstellungen gelten ab dem nächsten Start auf allen Geräten" />

      <div className="grid cols">
        <Karte titel="Startwerte">
          <p className="lbl">Speicherort: dein Konto.</p>
          <ApiStatus anfrage={liste.daten ? einstellungen : liste} />
          {liste.daten && einstellungen.daten && <Formular key={JSON.stringify(standard)} />}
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

function Formular() {
  const { standard, setStandard, beobachtet, aktion } = useFilter();
  const [tage, setTage] = useState(standard.tage);
  const [ticker, setTicker] = useState(standard.ticker);
  const [geaendert, setGeaendert] = useState(false);

  function speichern() {
    setGeaendert(false);
    setStandard(tage, beobachtet.find((w) => w.ticker === ticker)?.wertpapier_id ?? null);
  }

  return (
    <>
      <span className="lbl">Standard-Zeitraum</span>
      <Auswahl label="Standard-Zeitraum" werte={zeitraeume} aktiv={tage} waehlen={(t) => { setTage(t); setGeaendert(true); }} format={(t) => `${t} Tage`} />
      <label className="lbl" htmlFor="stdwp">Standard-Wertpapier (aus Beobachtungsliste)</label>
      <select id="stdwp" className="input" value={ticker} disabled={!beobachtet.length}
        onChange={(e) => { setTicker(e.target.value); setGeaendert(true); }}>
        {!beobachtet.length && <option value="">Beobachtungsliste leer</option>}
        {beobachtet.map((w) => <option key={w.ticker} value={w.ticker}>{w.ticker} – {w.name}</option>)}
      </select>
      {!beobachtet.length && <p>Füge zuerst auf der Seite <Link to="/wertpapiere">Wertpapiere</Link> einen Wert hinzu.</p>}
      <div className="row">
        <button type="button" className="btn primary" disabled={aktion.aktiv} onClick={speichern}>Speichern</button>
        {aktion.aktiv && <span role="status">Speichert …</span>}
        {!geaendert && aktion.fehler && <span role="alert" className="neg">{aktion.fehler}</span>}
        {!geaendert && aktion.gespeichert && <span role="status" className="pos">✓ Gespeichert</span>}
      </div>
    </>
  );
}
