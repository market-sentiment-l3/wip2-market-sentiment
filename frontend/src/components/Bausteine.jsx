import { useState } from 'react';

export function Logo() {
  return (
    <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M7 48V16L24 35 40 14V47L56 26" fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="56" cy="12" r="5" fill="var(--vergleich)" />
    </svg>
  );
}

export function Modus() {
  const [tag, setTag] = useState(document.documentElement.classList.contains('tagmodus'));
  function wechseln() {
    document.documentElement.classList.toggle('tagmodus', !tag);
    setTag(!tag);
    try {
      localStorage.setItem('ms-modus', tag ? 'nacht' : 'tag');
    } catch {
      // Bei gesperrtem Speicher gilt die Wahl für die aktuelle Sitzung.
    }
  }
  return <button className="btn modus" aria-pressed={tag} onClick={wechseln}>Tagmodus</button>;
}

export function Tabelle({ label, children }) {
  return <div className="table-wrap" tabIndex={0} role="region" aria-label={label}>{children}</div>;
}

export function Auswahl({ label, werte, aktiv, waehlen, format = String }) {
  return (
    <div className="segment" role="group" aria-label={label}>
      {werte.map(wert => (
        <button key={wert} aria-pressed={wert === aktiv} className={wert === aktiv ? 'active' : ''} onClick={() => waehlen(wert)}>
          {format(wert)}
        </button>
      ))}
    </div>
  );
}

export function zahl(wert, stellen = 1) {
  return wert.toFixed(stellen).replace('.', ',');
}

// Kleine wiederverwendbare Bausteine für alle Seiten.

export function Karte({ titel, tag, kann, className = '', children }) {
  return (
    <section className={`card ${className}`}>
      {(titel || tag) && (
        <div className="card-head">
          {titel && <h2>{titel}</h2>}
          {tag && <span className={`tag ${kann ? 'kann' : ''}`}>{tag}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Klasse({ klasse, children }) {
  return <span className={`pill ${klasse}`}>{children ?? klasse}</span>;
}

// Zahl mit Vorzeichen und Komma, z. B. +0,50
export function vorzeichen(wert, stellen = 2) {
  const text = zahl(Math.abs(wert), stellen);
  if (wert > 0) return `+${text}`;
  if (wert < 0) return `−${text}`;
  return `±${text}`;
}

export function klasseVonScore(score) {
  if (score >= 55) return 'positiv';
  if (score <= 45) return 'negativ';
  return 'neutral';
}

export function Seitenkopf({ titel, text }) {
  return (
    <div>
      <div className="page-head">
        <h1>{titel}</h1>
        <span className="pill hinweis">Fiktive Beispieldaten</span>
      </div>
      {text && <p className="sub">{text}</p>}
    </div>
  );
}
