import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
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

// Rahmen für alle Seiten nach dem Login: Kopfzeile mit Navigation, darunter der Seiteninhalt.
export default function Layout() {
  const [navigationOffen, setNavigationOffen] = useState(false);
  const location = useLocation();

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
          <div className="mobile-account">
            <span className="avatar" title="Angemeldeter Benutzer">MS</span>
            <Link to="/login" className="btn">Abmelden</Link>
          </div>
        </nav>
        <div className="topbar-right">
          <span className="avatar" title="Angemeldeter Benutzer">MS</span>
          <Link to="/login" className="btn">Abmelden</Link>
        </div>
      </header>
      <main className="page">
        {/* key: Beim Wechsel auf eine andere Seite verschwindet eine Fehlermeldung wieder. */}
        <Fehlergrenze key={location.pathname}>
          <Suspense fallback={<p role="status">Seite wird geladen …</p>}>
            <Outlet />
          </Suspense>
        </Fehlergrenze>
        <p className="footnote">Keine Anlageempfehlung. Analyse der Nachrichtenstimmung zu Informationszwecken.</p>
      </main>
    </>
  );
}
