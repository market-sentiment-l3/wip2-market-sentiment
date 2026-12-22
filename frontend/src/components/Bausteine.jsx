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
  const text = Math.abs(wert).toFixed(stellen).replace('.', ',');
  if (wert > 0) return `+${text}`;
  if (wert < 0) return `−${text}`;
  return `±${text}`;
}

export function klasseVonScore(score) {
  if (score >= 55) return 'positiv';
  if (score <= 45) return 'negativ';
  return 'neutral';
}

export function Seitenkopf({ titel, text, demo = true }) {
  return (
    <div>
      <div className="page-head">
        <h1>{titel}</h1>
        {demo && <span className="pill hinweis">Fiktive Beispieldaten</span>}
      </div>
      {text && <p className="sub">{text}</p>}
    </div>
  );
}
