import { useState } from 'react';
import Filterleiste from '../components/Filterleiste.jsx';
import { ApiStatus, Karte, Klasse, Seitenkopf, vorzeichen } from '../components/Bausteine.jsx';
import { useFilter } from '../FilterContext.jsx';
import { useApi } from '../useApi.js';
import { listenpfad, originalLink, textteile } from '../lib/nachrichten.js';

const KLASSEN = ['alle', 'positiv', 'neutral', 'negativ'];
const zeitformat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });
const feldnamen = { url: 'Link', zusammenfassung: 'Zusammenfassung', quelle: 'Quelle' };

function Hinweise({ meldung }) {
  const fehlt = meldung.fehlende_felder?.map(feld => feldnamen[feld] ?? feld).join(', ');
  return (
    <>
      {meldung.ist_testdaten && <span className="pill hinweis">TEST</span>}
      {meldung.qualitaet === 'unvollstaendig' && (
        <span className="pill hinweis" title={fehlt ? 'Fehlt: ' + fehlt : undefined}>
          ⚠ unvollständig{fehlt && <span className="lbl"> · fehlt: {fehlt}</span>}
        </span>
      )}
    </>
  );
}

function MarkierterText({ text, treffer, feld }) {
  return textteile(text, treffer, feld).map(({ text: teil, treffer: t }, index) => {
    if (!t) return teil;
    const klasse = t.polaritaet > 0 ? 'positiv' : 'negativ';
    return (
      <mark className={`pill ${klasse}`} key={index} aria-label={`${teil}, ${klasse}${t.verneint ? ', verneint' : ''}`}>
        {t.verneint ? <s>{teil}</s> : teil}
      </mark>
    );
  });
}

function Detail({ id }) {
  const detail = useApi('nachrichten/' + id);
  const n = detail.daten;
  const link = originalLink(n?.url);
  return (
    <Karte titel="Detailansicht" tag="LF-12">
      <ApiStatus anfrage={detail} />
      {n && (
        <>
          <h2><MarkierterText text={n.titel} treffer={n.treffer} feld="titel" /></h2>
          <div className="row">
            <span className="lbl">{n.quelle ?? 'Quelle fehlt'} · {zeitformat.format(new Date(n.zeit))} · {n.ticker}</span>
            <Hinweise meldung={n} />
          </div>
          {n.zusammenfassung && <p><MarkierterText text={n.zusammenfassung} treffer={n.treffer} feld="zusammenfassung" /></p>}
          {link && <a href={link} target="_blank" rel="noopener noreferrer">Originalnachricht öffnen</a>}
          <div className="row"><Klasse klasse={n.klasse} /><b>{vorzeichen(n.wert)}</b></div>
          <div className="box">
            <p>P = {n.rechnung.positiv} · N = {n.rechnung.negativ} · s = {vorzeichen(n.wert)}</p>
            <p className="mono">s = (P − N) / (P + N + 2) = {n.rechnung.formel.replaceAll('.', ',')}</p>
          </div>
          <p className="lbl">Durchgestrichene Treffer sind verneint und zählen mit umgekehrtem Vorzeichen.</p>
        </>
      )}
    </Karte>
  );
}

function Nachrichtenliste({ ticker, von, bis, klasse }) {
  const [seite, setSeite] = useState(1);
  const [id, setId] = useState(null);
  const anfrage = useApi(listenpfad(ticker, von, bis, klasse, seite));
  const daten = anfrage.daten;

  function blaettern(ziel) {
    setId(null);
    setSeite(ziel);
  }

  return (
    <>
      <ApiStatus anfrage={anfrage} />
      {daten && (
        <>
          {daten.nachrichten.length === 0 && <p role="status">Keine Nachrichten für diese Auswahl.</p>}
          {daten.nachrichten.length > 0 && (
            <div className="table-wrap" tabIndex="0" role="region" aria-label="Nachrichtenliste, horizontal scrollbar">
              <table>
                <thead>
                  <tr><th>Zeitpunkt</th><th>Ticker</th><th>Überschrift</th><th>Quelle</th><th>Klasse</th><th className="num">Score</th></tr>
                </thead>
                <tbody>
                  {daten.nachrichten.map(n => (
                    <tr key={n.id} style={{ background: id === n.id ? 'var(--bg)' : undefined }}>
                      <td className="lbl">{zeitformat.format(new Date(n.zeit))}</td>
                      <td><b>{n.ticker}</b></td>
                      <td>
                        <button className="table-link" type="button" aria-pressed={id === n.id} onClick={() => setId(n.id)}>
                          {n.titel}
                        </button>{' '}
                        <Hinweise meldung={n} />
                      </td>
                      <td className="lbl">{n.quelle ?? '–'}</td>
                      <td><Klasse klasse={n.klasse} /></td>
                      <td className="num">{vorzeichen(n.wert)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="row">
            <button className="btn" disabled={seite <= 1} onClick={() => blaettern(seite - 1)}>Zurück</button>
            <span role="status">{daten.gesamt} Nachrichten · Seite {seite} von {Math.max(1, daten.seiten)}</span>
            <button className="btn" disabled={seite >= daten.seiten} onClick={() => blaettern(seite + 1)}>Weiter</button>
          </div>
          {id !== null && <Detail key={id} id={id} />}
        </>
      )}
    </>
  );
}

export default function Nachrichten() {
  const [klasse, setKlasse] = useState('alle');
  const { ticker, bereich: { von, bis }, fehler } = useFilter();
  return (
    <>
      <Seitenkopf beispiele={false} titel="Nachrichten" text="Wähle eine Überschrift, um die Bewertung im Detail zu sehen." />
      <Filterleiste beispiele={false} />
      <Karte>
        <div className="row">
          <span className="lbl">Klasse</span>
          <div className="segment" role="group" aria-label="Filter nach Klasse">
            {KLASSEN.map(k => (
              <button key={k} className={k === klasse ? 'active' : ''} aria-pressed={k === klasse} onClick={() => setKlasse(k)}>{k}</button>
            ))}
          </div>
          <span className="tag" style={{ marginLeft: 'auto' }}>Soll · LF-27 · LF-12</span>
        </div>
        {!ticker && <p role="status">Wähle ein Wertpapier aus der Beobachtungsliste.</p>}
        {ticker && !fehler && (
          <Nachrichtenliste key={JSON.stringify([ticker, von, bis, klasse])} ticker={ticker} von={von} bis={bis} klasse={klasse} />
        )}
      </Karte>
    </>
  );
}
