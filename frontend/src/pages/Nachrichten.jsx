import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFilter } from '../FilterContext.jsx';
import { ApiStatus, Auswahl, Karte, Klasse, Seitenkopf, Tabelle, vorzeichen } from '../components/Bausteine.jsx';
import Filterleiste from '../components/Filterleiste.jsx';
import { listenpfad, originalLink, textteile } from '../lib/nachrichten.js';
import { useApi } from '../useApi.js';

const KLASSEN = ['alle', 'positiv', 'neutral', 'negativ'];
const zeitformat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });
const zeitText = (zeit) => zeitformat.format(new Date(zeit));
const feldnamen = { url: 'Link', zusammenfassung: 'Zusammenfassung', quelle: 'Quelle' };

function Hinweise({ meldung }) {
  const fehlt = meldung.fehlende_felder?.map((feld) => feldnamen[feld] ?? feld).join(', ');
  return (
    <>
      {meldung.ist_testdaten && <span className="pill hinweis">TEST</span>}
      {meldung.qualitaet === 'unvollstaendig' && (
        <span className="pill hinweis">⚠ unvollständig{fehlt && `, fehlt: ${fehlt}`}</span>
      )}
    </>
  );
}

function Titel({ meldung, aktiv, oeffnen }) {
  return (
    <button type="button" className="table-link" aria-pressed={aktiv} onClick={() => oeffnen(meldung.id)}>
      {meldung.titel}
    </button>
  );
}

export default function Nachrichten() {
  const [klasse, setKlasse] = useState('alle');
  const [stand, setStand] = useState({});
  const { ticker, bereich: { von, bis }, fehler } = useFilter();

  // Bei einer neuen Auswahl beginnt die Liste auf Seite 1 und das alte Detail verschwindet.
  const auswahl = [ticker, von, bis, klasse].join('|');
  const { seite, offen } = stand.auswahl === auswahl ? stand : { seite: 1, offen: null };
  const setOffen = (id) => setStand({ auswahl, seite, offen: id });
  const blaettern = (ziel) => setStand({ auswahl, seite: ziel, offen: null });

  const anfrage = useApi(ticker && !fehler ? listenpfad(ticker, von, bis, klasse, seite) : null);
  const daten = anfrage.daten;

  return (
    <>
      <Seitenkopf beispiele={false} titel="Nachrichten" text="Wähle eine Überschrift, um die Bewertung im Detail zu sehen." />
      <Filterleiste beispiele={false} />
      <Karte>
        <div className="row">
          <span className="lbl">Klasse</span>
          <Auswahl label="Filter nach Klasse" werte={KLASSEN} aktiv={klasse} waehlen={setKlasse} />
        </div>
        {!ticker && <p role="status">Wähle ein Wertpapier aus der Beobachtungsliste.</p>}
        <ApiStatus anfrage={anfrage} />
        {daten?.nachrichten.length === 0 && <p role="status">Keine Nachrichten für diese Auswahl.</p>}
        {!!daten?.nachrichten.length && (
          <>
            <div className="nachrichten-karten">
              {daten.nachrichten.map((n) => (
                <article key={n.id} className="box">
                  <div className="lbl">{zeitText(n.zeit)} · {n.ticker} · {n.quelle ?? 'Quelle fehlt'}</div>
                  <Titel meldung={n} aktiv={offen === n.id} oeffnen={setOffen} />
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
                  {daten.nachrichten.map((n) => (
                    <tr key={n.id} className={offen === n.id ? 'aktiv' : undefined}>
                      <td className="lbl zeit">{zeitText(n.zeit)}</td>
                      <td><b>{n.ticker}</b></td>
                      <td><Titel meldung={n} aktiv={offen === n.id} oeffnen={setOffen} /> <Hinweise meldung={n} /></td>
                      <td className="lbl">{n.quelle ?? '–'}</td>
                      <td><Klasse klasse={n.klasse} /></td>
                      <td className="num">{vorzeichen(n.wert)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Tabelle>
            <div className="row">
              <button type="button" className="btn" disabled={seite <= 1} onClick={() => blaettern(seite - 1)}>Zurück</button>
              <span role="status">{daten.gesamt} {daten.gesamt === 1 ? 'Nachricht' : 'Nachrichten'} · Seite {seite} von {Math.max(1, daten.seiten)}</span>
              <button type="button" className="btn" disabled={seite >= daten.seiten} onClick={() => blaettern(seite + 1)}>Weiter</button>
            </div>
          </>
        )}
      </Karte>
      {offen !== null && <Sprungziel key={offen}><Detail id={offen} /></Sprungziel>}
    </>
  );
}

function MarkierterText({ text, treffer, feld }) {
  return textteile(text, treffer, feld).map(({ text: teil, treffer: t }, index) => {
    if (!t) return teil;
    const klasse = t.polaritaet > 0 ? 'positiv' : 'negativ';
    return (
      <mark className={`treffer ${klasse}`} key={index}>
        {t.verneint ? <s>{teil}</s> : teil}
      </mark>
    );
  });
}

// Das Detail steht unter bis zu 25 Meldungen. Beim Öffnen springt die Seite dorthin, auch für die Tastatur.
function Sprungziel({ children }) {
  const ziel = useRef(null);
  useEffect(() => {
    ziel.current.focus({ preventScroll: true });
    ziel.current.scrollIntoView({ block: 'start' });
  }, []);
  return <div ref={ziel} tabIndex={-1} className="sprungziel">{children}</div>;
}

function Detail({ id }) {
  const detail = useApi('nachrichten/' + id);
  const n = detail.daten;
  if (!n) return <Karte titel="Detailansicht"><ApiStatus anfrage={detail} /></Karte>;
  const link = originalLink(n.url);

  return (
    <Karte titel={`Warum ist diese Meldung ${n.klasse}?`}>
      <strong className="wertpapier"><MarkierterText text={n.titel} treffer={n.treffer} feld="titel" /></strong>
      <div className="row">
        <span className="lbl">{n.quelle ?? 'Quelle fehlt'} · {zeitText(n.zeit)} · {n.ticker}</span>
        <Hinweise meldung={n} />
      </div>
      {n.zusammenfassung && <p><MarkierterText text={n.zusammenfassung} treffer={n.treffer} feld="zusammenfassung" /></p>}
      {link && <a href={link} target="_blank" rel="noopener noreferrer">Originalnachricht öffnen ↗</a>}
      <div>
        <span className="lbl">Gefundene Begriffe{!n.treffer.length && ': keine'}</span>
        <ul className="liste">
          {n.treffer.map((t, index) => (
            <li key={index} className="row">
              <Klasse klasse={t.polaritaet > 0 ? 'positiv' : 'negativ'}>{t.verneint ? <s>{t.begriff}</s> : t.begriff}</Klasse>
              <span className="lbl">
                {t.feld === 'titel' ? 'Überschrift' : 'Zusammenfassung'}, zählt {t.gewicht}-fach
                {t.verneint && ' · verneint, zählt umgekehrt'}
              </span>
            </li>
          ))}
        </ul>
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
