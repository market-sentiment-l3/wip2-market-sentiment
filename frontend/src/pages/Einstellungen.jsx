import { useBenutzer } from '../BenutzerContext.jsx';
import { useFilter, zeitraeume } from '../FilterContext.jsx';
import { useState } from 'react';
import { Karte, ApiStatus, Seitenkopf } from '../components/Bausteine.jsx';

export default function Einstellungen() {
  const { standard, liste, einstellungen } = useFilter();
  if (!liste.daten || !einstellungen.daten) return <><ApiStatus anfrage={liste} /><ApiStatus anfrage={einstellungen} /></>;
  return <Formular key={JSON.stringify(standard)} />;
}

function Formular() {
  const { standard, setStandard, beobachtet, aktion } = useFilter();
  const { name, profil } = useBenutzer();
  const [tage, setTage] = useState(standard.tage);
  const [ticker, setTicker] = useState(standard.ticker);
  const [dirty, setDirty] = useState(false);

  return (
    <>
      <Seitenkopf beispiele={false} titel="Einstellungen" text="Voreinstellungen gelten ab dem nächsten Start auf allen Geräten" />

      <div className="grid cols">
        <Karte titel="Persönliche Voreinstellungen" tag="LF-03">
          <span className="lbl">Standard-Zeitraum</span>
          <div className="segment" role="group" aria-label="Standard-Zeitraum" style={{ alignSelf: 'flex-start' }}>
            {zeitraeume.map((t) => (
              <button key={t} className={t === tage ? 'active' : ''} aria-pressed={t === tage} onClick={() => { setTage(t); setDirty(true); }}>{t} Tage</button>
            ))}
          </div>
          <label className="lbl" htmlFor="stdwp">Standard-Wertpapier (aus Beobachtungsliste)</label>
          <select id="stdwp" className="input" value={ticker} disabled={!beobachtet.length}
            onChange={(e) => { setTicker(e.target.value); setDirty(true); }}>
            {!beobachtet.length && <option value="">Beobachtungsliste leer</option>}
            {beobachtet.map((w) => <option key={w.ticker} value={w.ticker}>{w.ticker} – {w.name}</option>)}
          </select>
          <div className="row">
            <button className="btn primary" disabled={aktion.aktiv} onClick={() => {
              setDirty(false);
              setStandard(tage, beobachtet.find(w => w.ticker === ticker)?.wertpapier_id ?? null);
            }}>Speichern</button>
            {aktion.aktiv && <span role="status">Speichert …</span>}
            {aktion.fehler && <span role="alert">{aktion.fehler}</span>}
            {!dirty && aktion.gespeichert && <span role="status">Gespeichert</span>}
          </div>
        </Karte>

        <Karte titel="Konto">
          <p style={{ fontSize: 14, lineHeight: 1.7 }}>{name}{profil?.rolle === 'admin' && ' (Admin)'}<br /><span className="lbl">Angemeldet mit Microsoft</span></p>
        </Karte>
      </div>
    </>
  );
}
