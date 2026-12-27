import { useState } from 'react';
import Filterleiste from '../components/Filterleiste.jsx';
import { Auswahl, Karte, Klasse, Seitenkopf, Tabelle, vorzeichen } from '../components/Bausteine.jsx';
import { nachrichten } from '../data/beispieldaten.js';

const KLASSEN = ['alle', 'positiv', 'neutral', 'negativ'];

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
      <Seitenkopf titel="Nachrichten" text="Bewertete Nachrichten mit Klasse und Score · Klick öffnet die Detailansicht" />
      <Filterleiste />

      <Karte>
        <div className="row">
          <span className="lbl">Klasse</span>
          <Auswahl label="Filter nach Klasse" werte={KLASSEN} aktiv={filter} waehlen={filtern} />
          <span className="tag" style={{ marginLeft: 'auto' }}>Soll · LF-27 · LF-12</span>
        </div>
        <div className="nachrichten-karten">
          {liste.map(n => (
            <article key={n.id} className="box">
              <div className="lbl">{n.zeit} · {n.ticker} · {n.quelle}</div>
              <button className="table-link" aria-pressed={auswahl === n} onClick={() => setAuswahl(n)}>{n.titel}</button>
              <div className="row">
                <Klasse klasse={n.klasse} /> {vorzeichen(n.wert)}
                {n.test && <span className="pill hinweis">TEST</span>}
                {n.unvollstaendig && <span className="pill hinweis">⚠ unvollständig</span>}
              </div>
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
                <tr key={n.id} style={{ background: auswahl?.id === n.id ? 'var(--bg)' : undefined }}>
                  <td className="lbl" style={{ whiteSpace: 'nowrap' }}>{n.zeit}</td>
                  <td><b>{n.ticker}</b></td>
                  <td>
                    <button className="table-link" type="button" aria-pressed={auswahl?.id === n.id} onClick={() => setAuswahl(n)}>
                      {n.titel}
                    </button>{' '}
                    {n.test && <span className="pill hinweis">TEST</span>}
                    {n.unvollstaendig && <span className="pill hinweis" title="unvollständig, fehlt Zusammenfassung">⚠ unvollständig</span>}
                  </td>
                  <td className="lbl">{n.quelle}</td>
                  <td><Klasse klasse={n.klasse} /></td>
                  <td className="num">{vorzeichen(n.wert)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tabelle>
        <span className="lbl">{liste.length} Nachrichten · Blättern folgt mit der API (25 je Seite)</span>
      </Karte>

      {auswahl && (
        <Karte titel="Detailansicht" tag="LF-12">
          <div style={{ fontSize: 18, fontWeight: 600 }}>„{auswahl.titel}“</div>
          <div className="lbl">{auswahl.quelle} · {auswahl.zeit} · {auswahl.ticker}</div>
          <div className="row"><span className="lbl">Ergebnis:</span><Klasse klasse={auswahl.klasse} /><b>{vorzeichen(auswahl.wert)}</b></div>
          <div className="box mono">
            s = (P − N) / (P + N + 2) · positiv &gt; 0,05 · negativ &lt; −0,05
          </div>
          <span className="lbl">
            Gefundene Wörter und die Zahlen P und N liefert später die API. Verfahren: Lexikon (Loughran-McDonald), Version 1.0.
          </span>
        </Karte>
      )}
    </>
  );
}
