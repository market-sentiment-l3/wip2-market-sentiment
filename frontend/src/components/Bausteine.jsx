// Kleine wiederverwendbare Bausteine für alle Seiten.

export function Tabelle({ label, children }) {
  return <div className="table-wrap" tabIndex={0} role="region" aria-label={label}>{children}</div>;
}

export function Auswahl({ label, werte, aktiv, waehlen, format = String }) {
  return (
    <div className="segment" role="group" aria-label={label}>
      {werte.map(wert => (
        <button type="button" key={wert} aria-pressed={wert === aktiv} className={wert === aktiv ? 'active' : ''} onClick={() => waehlen(wert)}>
          {format(wert)}
        </button>
      ))}
    </div>
  );
}

export function zahl(wert, stellen = 1) {
  return wert.toFixed(stellen).replace('.', ',');
}

export function Karte({ titel, tag, className = '', children }) {
  return (
    <section className={`card ${className}`}>
      {(titel || tag) && (
        <div className="card-head">
          {titel && <h2>{titel}</h2>}
          {tag && <span className="tag">{tag}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

// Eine Kennzahl mit Beschriftung, z. B. in der Kachelreihe auf Dashboard und Marktdaten.
export function Kennzahl({ label, wert, einheit, ton = '', children }) {
  return (
    <Karte>
      <h2 className="lbl">{label}</h2>
      {wert != null && <div className={`big ${ton}`}>{wert}{einheit && <span className="einheit"> {einheit}</span>}</div>}
      {children}
    </Karte>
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

// Datum der API (2026-12-02) in deutscher Schreibweise
export function datumText(tag) {
  return tag.split('-').reverse().join('.');
}

export function klasseVonScore(score) {
  if (score >= 55) return 'positiv';
  if (score <= 45) return 'negativ';
  return 'neutral';
}

export function ApiStatus({ anfrage }) {
  if (anfrage.laden) return <p role="status">Daten werden geladen …</p>;
  if (anfrage.fehler) return <div role="alert" className="error">{anfrage.fehler} <button className="btn" onClick={anfrage.neu}>Erneut versuchen</button></div>;
  return null;
}

export function Seitenkopf({ titel, text, beispiele = true }) {
  return (
    <div>
      <div className="page-head">
        <h1>{titel}</h1>
        {beispiele && <span className="pill hinweis">Fiktive Beispieldaten</span>}
      </div>
      {text && <p className="sub">{text}</p>}
    </div>
  );
}
