import { createContext, useContext, useEffect, useState } from 'react';
import { apiGet } from './lib/api.js';
import { sitzungsName } from './lib/anmeldung.js';

// Wer ist angemeldet? Gilt für alle Seiten außer der Login-Seite (LF-01).
//   zustand: laedt | datenbank_startet | bereit | gesperrt | fehler
//   name:    für die Kopfzeile, kommt schon vor dem Profil aus der Sitzung
//   profil:  Antwort von GET /api/me, null solange sie fehlt
const BenutzerContext = createContext(null);

// Eine pausierte Datenbank braucht bis zu etwa einer Minute zum Starten.
const VERSUCHE = 8;
const PAUSE_MS = 10_000;

export function useBenutzer() {
  return useContext(BenutzerContext);
}

export function BenutzerProvider({ children }) {
  const [zustand, setZustand] = useState('laedt');
  const [name, setName] = useState('');
  const [profil, setProfil] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer;

    async function profilLaden(versuch) {
      try {
        const daten = await apiGet('me', { signal });
        if (signal.aborted) return;
        setProfil(daten);
        setName(daten.anzeigename);
        setZustand('bereit');
      } catch (err) {
        if (signal.aborted) return;
        if (err.status === 401) {
          window.location.replace('/login');
        } else if (err.code === 'KONTO_GESPERRT') {
          setZustand('gesperrt');
        } else if (err.code === 'DATENBANK_NICHT_ERREICHBAR' && versuch < VERSUCHE) {
          setZustand('datenbank_startet');
          timer = setTimeout(() => profilLaden(versuch + 1), PAUSE_MS);
        } else {
          setZustand('fehler');
        }
      }
    }

    sitzungsName(signal)
      .then((ausSitzung) => !signal.aborted && setName((bisher) => bisher || ausSitzung))
      .catch(() => {}); // Der Name kommt dann mit dem Profil
    profilLaden(1);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  // Nach dem Abmelden zeigt die Zurück-Taste sonst eine gespeicherte Seite, ohne den Server zu fragen (T-03).
  useEffect(() => {
    const neuLaden = (e) => e.persisted && window.location.reload();
    window.addEventListener('pageshow', neuLaden);
    return () => window.removeEventListener('pageshow', neuLaden);
  }, []);

  return <BenutzerContext.Provider value={{ zustand, name, profil }}>{children}</BenutzerContext.Provider>;
}
