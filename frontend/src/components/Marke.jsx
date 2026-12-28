import { useState } from 'react';

// Logo und Farbmodus, gemeinsam für Kopfzeile und Login.

export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 64 64" aria-hidden="true">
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
  return <button type="button" className="btn modus" aria-pressed={tag} onClick={wechseln}>Tagmodus</button>;
}
