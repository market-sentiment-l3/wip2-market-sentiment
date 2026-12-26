import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useBenutzer } from '../BenutzerContext.jsx';
import { FilterProvider } from '../FilterContext.jsx';
import { abmeldeAdresse } from '../lib/anmeldung.js';
import { seiten } from '../routes.jsx';
import Fehlergrenze from './Fehlergrenze.jsx';

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="7" fill="#1F5FA8" />
      <path d="M6 19l5-6 4 3 7-8" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Angemeldete Person und Abmelden (LF-01). Steht in der Kopfzeile und auf kleinen Bildschirmen im Menü.
function Konto() {
  const { name } = useBenutzer();
  return (
    <>
      {name && (
        <span className="konto" title={`Angemeldet als ${name}`}>
          <span className="avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
          <span className="konto-name">{name}</span>
        </span>
      )}
      {/* Kein <Link>: Das Abmelden übernimmt der Server, nicht der React Router. */}
      <a href={abmeldeAdresse} className="btn">Abmelden</a>
    </>
  );
}

function Kontohinweis({ zustand }) {
  if (zustand === 'datenbank_startet') {
    return <div className="notice" role="status">Datenbank wird gestartet. Das dauert bis zu einer Minute.</div>;
  }
  if (zustand === 'fehler') {
    return <div className="notice" role="status">Dein Profil konnte nicht geladen werden. Bitte lade die Seite später neu.</div>;
  }
  return null;
}

function Gesperrt() {
  return (
    <section className="card" role="alert">
      <h1>Konto gesperrt</h1>
      <p>Mit diesem Konto kannst du Market Sentiment zurzeit nicht nutzen. Bitte wende dich an das Projektteam.</p>
    </section>
  );
}

// Rahmen für alle Seiten nach dem Login: Kopfzeile mit Navigation, darunter der Seiteninhalt.
export default function Layout() {
  const [navigationOffen, setNavigationOffen] = useState(false);
  const location = useLocation();
  const { zustand } = useBenutzer();

  useEffect(() => {
    setNavigationOffen(false);
  }, [location.pathname]);

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand"><Logo /> Market Sentiment</Link>
        <button
          className="nav-toggle"
          type="button"
          aria-expanded={navigationOffen}
          aria-controls="hauptnavigation"
          onClick={() => setNavigationOffen((offen) => !offen)}
        >
          <span aria-hidden="true">{navigationOffen ? '×' : '☰'}</span>
          <span>{navigationOffen ? 'Schließen' : 'Menü'}</span>
        </button>
        <nav id="hauptnavigation" className={`topnav ${navigationOffen ? 'is-open' : ''}`} aria-label="Hauptnavigation">
          {seiten.map((s) => (
            <NavLink key={s.pfad} to={s.pfad} end={s.pfad === '/'}>{s.titel}</NavLink>
          ))}
          <div className="mobile-account"><Konto /></div>
        </nav>
        <div className="topbar-right"><Konto /></div>
      </header>
      <main className="page">
        <Kontohinweis zustand={zustand} />
        {zustand === 'laedt' && <p role="status">Profil wird geladen …</p>}
        {zustand === 'gesperrt' && <Gesperrt />}
        {zustand === 'bereit' && (
          <FilterProvider>
          // key: Beim Wechsel auf eine andere Seite verschwindet eine Fehlermeldung wieder.
          <Fehlergrenze key={location.pathname}>
            <Suspense fallback={<p role="status">Seite wird geladen …</p>}>
              <Outlet />
            </Suspense>
          </Fehlergrenze>
          </FilterProvider>
        )}
        <p className="footnote">Keine Anlageempfehlung. Analyse der Nachrichtenstimmung zu Informationszwecken.</p>
      </main>
    </>
  );
}
