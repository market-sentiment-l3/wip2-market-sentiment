import { lazy } from 'react';

// Jede Seite wird erst beim Öffnen geladen, das verkürzt den ersten Aufruf.
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Nachrichten = lazy(() => import('./pages/Nachrichten.jsx'));
const Marktdaten = lazy(() => import('./pages/Marktdaten.jsx'));
const Analyse = lazy(() => import('./pages/Analyse.jsx'));
const Wertpapiere = lazy(() => import('./pages/Wertpapiere.jsx'));
const Auswertungen = lazy(() => import('./pages/Auswertungen.jsx'));
const Einstellungen = lazy(() => import('./pages/Einstellungen.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const NichtGefunden = lazy(() => import('./pages/NichtGefunden.jsx'));

// Alle Seiten der Anwendung. Die Reihenfolge bestimmt die Navigation.
export const seiten = [
  { pfad: '/', titel: 'Dashboard', element: <Dashboard /> },
  { pfad: '/nachrichten', titel: 'Nachrichten', element: <Nachrichten /> },
  { pfad: '/marktdaten', titel: 'Marktdaten', element: <Marktdaten /> },
  { pfad: '/analyse', titel: 'Sentiment-Analyse', element: <Analyse /> },
  { pfad: '/wertpapiere', titel: 'Wertpapiere', element: <Wertpapiere /> },
  { pfad: '/auswertungen', titel: 'Auswertungen', element: <Auswertungen /> },
  { pfad: '/einstellungen', titel: 'Einstellungen', element: <Einstellungen /> },
];

export const login = <Login />;
export const nichtGefunden = <NichtGefunden />;
