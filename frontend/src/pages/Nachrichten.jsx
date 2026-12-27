import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Auswahl, Karte, Klasse, Seitenkopf, Tabelle, vorzeichen } from '../components/Bausteine.jsx';
import Filterleiste from '../components/Filterleiste.jsx';
import { nachrichten } from '../data/beispieldaten.js';

const KLASSEN = ['alle', 'positiv', 'neutral', 'negativ'];

function Hinweise({ meldung }) {
  return (
    <>
      {meldung.test && <span className="pill hinweis">TEST</span>}
      {meldung.unvollstaendig && <span className="pill hinweis">⚠ Zusammenfassung fehlt</span>}
    </>
  );
}

function Titel({ meldung, aktiv, oeffnen }) {
  return (
    <button type="button" className="table-link" aria-pressed={aktiv} onClick={() => oeffnen(meldung)}>
      {meldung.titel}
    </button>
  );
}

export default function Nachrichten() {
  const [filter, setFilter] = useState('alle');
  const [auswahl, setAuswahl] = useState(nachrichten[0]);
  const liste = nachrichten.filter((n) => filter === 'alle' || n.klasse === filter);

  function filtern(klasse) {
    setFilter(klasse);
    if (klasse !== 'alle' && auswahl?.klasse !== klasse) setAuswahl(null);
  }

  return (
    <>
      <Seitenkopf titel="Nachrichten" text="Wähle eine Überschrift, um die Bewertung im Detail zu sehen." />
      <Filterleiste />

      <Karte>
        <div className="row">
          <span className="lbl">Klasse</span>
          <Auswahl label="Filter nach Klasse" werte={KLASSEN} aktiv={filter} waehlen={filtern} />
        </div>
        <div className="nachrichten-karten">
          {liste.map((n) => (
            <article key={n.id} className="box">
              <div className="lbl">{n.zeit} · {n.ticker} · {n.quelle}</div>
              <Titel meldung={n} aktiv={auswahl?.id === n.id} oeffnen={setAuswahl} />
              <div className="row"><Klasse klasse={n.klasse} /> {vorzeichen(n.wert)} <Hinweise meldung={n} /></div>
            </article>
          ))}
        </div>
        <Tabelle label="Nachrichtenliste">
          <table>
            <thead>
              <tr><th>Zeitpunkt</th><th>Ticker</th><th>Überschrift</th><th>Quelle</th><th>Klasse</th><th className="num">Score</th></tr>
            </thead>
            <tbody>
              {liste.map((n) => (
                <tr key={n.id} className={auswahl?.id === n.id ? 'aktiv' : undefined}>
                  <td className="lbl zeit">{n.zeit}</td>
                  <td><b>{n.ticker}</b></td>
                  <td><Titel meldung={n} aktiv={auswahl?.id === n.id} oeffnen={setAuswahl} /> <Hinweise meldung={n} /></td>
                  <td className="lbl">{n.quelle}</td>
                  <td><Klasse klasse={n.klasse} /></td>
                  <td className="num">{vorzeichen(n.wert)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tabelle>
        <span className="lbl" role="status">{liste.length} von {nachrichten.length} Beispielnachrichten</span>
      </Karte>

      {auswahl && <Detail meldung={auswahl} />}
    </>
  );
}

function Detail({ meldung: n }) {
  return (
    <Karte titel={`Warum ist diese Meldung ${n.klasse}?`}>
      <strong className="wertpapier">{n.titel}</strong>
      <div className="lbl">{n.quelle} · {n.zeit} · {n.ticker} · kein Link, weil die Meldung fiktiv ist</div>
      <div className="row">
        <span className="lbl">Gefundene Begriffe:</span>
        {!n.treffer.length && <span>keine</span>}
        {n.treffer.map((t) => (
          <span key={t.begriff} className="row">
            <Klasse klasse={t.polaritaet > 0 ? 'positiv' : 'negativ'}>{t.verneint ? <s>{t.begriff}</s> : t.begriff}</Klasse>
            <span className="lbl">
              {t.feld === 'titel' ? 'Überschrift' : 'Zusammenfassung'}, zählt {t.gewicht}-fach
              {t.verneint && ' · verneint, zählt umgekehrt'}
            </span>
          </span>
        ))}
      </div>
      <div className="box">
        <p>Positiv P = {n.rechnung.positiv} · Negativ N = {n.rechnung.negativ}</p>
        <p className="mono">s = (P − N) / (P + N + 2) = {n.rechnung.formel.replaceAll('.', ',').replaceAll('-', '−')}</p>
      </div>
      <div className="row"><span className="lbl">Ergebnis:</span><Klasse klasse={n.klasse} /><b>{vorzeichen(n.wert)}</b></div>
      <Link to="/analyse">Lexikon und Schwellenwerte →</Link>
    </Karte>
  );
}
