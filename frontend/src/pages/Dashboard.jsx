import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FARBEN, Klassenring, Verlaufsdiagramm } from '../components/Diagramme.jsx';
import { useFilter } from '../FilterContext.jsx';
import { Datenansicht, Testhinweis } from '../components/Datenansicht.jsx';
import { ApiStatus, Karte, Klasse, klasseVonScore, vorzeichen } from '../components/Bausteine.jsx';
import { datum, prozent, speichern, zeit } from '../lib/dashboard.js';
import { useApi } from '../useApi.js';

export default function Dashboard() {
  return (
    <Datenansicht titel="Dashboard">
      {pfade => <Inhalt key={pfade.sentiment} pfade={pfade} />}
    </Datenansicht>
  );
}

function Inhalt({ pfade }) {
  const { ticker, setTicker, setArt, beobachtet, optionen } = useFilter();
  function waehlen(symbol) {
    if (!optionen.some(w => w.ticker === symbol)) setArt('Alle');
    setTicker(symbol);
  }
  const score = useApi(pfade.sentiment);
  const news = useApi(pfade.nachrichten);
  const rang = useApi(pfade.rangliste);
  const methodik = useApi('methodik');
  return (
    <>
      <ApiStatus anfrage={score} />
      {score.daten && <Kennzahlen k={score.daten} />}
      <div className="grid cols">
        <Karte titel="Sentiment nach Wertpapier" tag="Optional">
          <ApiStatus anfrage={rang} />
          <Testhinweis daten={rang.daten} />
          {rang.daten?.eintraege.length === 0 && <p>Keine beobachteten Wertpapiere.</p>}
          {rang.daten?.eintraege.map(w => (
            <div key={w.ticker}>
              <button type="button" className="rang" style={{ width: '100%' }}
                aria-pressed={ticker === w.ticker} onClick={() => waehlen(w.ticker)}
                disabled={!beobachtet.some(e => e.ticker === w.ticker)}>
                <b>{w.ticker}</b>
                <span className="rang-balken">
                  {w.score != null && <span style={{ width: w.score + '%', background: FARBEN[klasseVonScore(w.score)] }} />}
                </span>
                <span>{w.score ?? '–'}</span>
              </button>
              {w.wenig_daten && w.score != null && <span className="lbl">Wenige Daten</span>}
              {w.datenstand === 'veraltet' && <span className="pill hinweis">Veraltet</span>}
            </div>
          ))}
        </Karte>
        <Karte className="span2">
          <div className="card-head"><h2>Nachrichtenanalyse</h2><Link to="/nachrichten">Alle Nachrichten →</Link></div>
          <ApiStatus anfrage={news} />
          <Testhinweis daten={news.daten} />
          {news.daten?.nachrichten.length === 0 && <p>Keine bewerteten Nachrichten im Zeitraum.</p>}
          {news.daten?.nachrichten.slice(0, 5).map(n => (
            <div key={n.id} className="row" style={{ flexWrap: 'nowrap', padding: '8px 0', borderBottom: '1px solid var(--line-soft)' }}>
              <Klasse klasse={n.klasse} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div>{n.titel}</div>
                <div className="lbl">{n.quelle || 'Quelle unbekannt'} · {zeit(n.zeit)}</div>
                {n.ist_testdaten && <span className="pill hinweis">TEST</span>}
                {n.qualitaet === 'unvollstaendig' && <span className="pill hinweis">Unvollständig · {n.fehlende_felder.join(', ')}</span>}
              </div>
              <b>{vorzeichen(n.wert)}</b>
            </div>
          ))}
        </Karte>
      </div>
      <Karte titel="Datenquellen & Analyseweg" tag="Optional">
        <ApiStatus anfrage={methodik} />
        {methodik.daten && <>
          <p>{methodik.daten.verfahren.name} · Version {methodik.daten.verfahren.version} · {methodik.daten.lexikon.quelle}</p>
          {methodik.daten.quellen.map(q => <p key={q.name}>{q.name} · letzter Import {zeit(q.letzter_import ?? q.letzterImport)}</p>)}
        </>}
        <Link to="/analyse">Mehr zur Methodik →</Link>
      </Karte>
    </>
  );
}

function Speichern({ daten }) {
  const [name, setName] = useState(daten.wertpapier + ' · ' + datum(daten.von) + ' – ' + datum(daten.bis));
  const [aktiv, setAktiv] = useState(false);
  const [meldung, setMeldung] = useState('');
  async function sichern(event) {
    event.preventDefault();
    if (aktiv || !name.trim()) return;
    setAktiv(true);
    setMeldung('');
    try {
      const a = await speichern(daten, name);
      setMeldung(a.name + ' gespeichert · Score ' + (a.score ?? '–') + ' · ' + a.meldungen +
        ' Meldungen · Trend ' + (a.trend == null ? '–' : vorzeichen(a.trend, 1)) +
        ' · positiv ' + prozent(a.positiv) + ' · neutral ' + prozent(a.neutral) + ' · negativ ' + prozent(a.negativ));
    } catch (err) {
      setMeldung(err.code === 'LIMIT_ERREICHT' ? 'Maximal 50 Auswertungen möglich.'
        : err.code ? err.message : 'Speichern fehlgeschlagen. Bitte erneut versuchen.');
    } finally {
      setAktiv(false);
    }
  }
  return (
    <form className="row" onSubmit={sichern}>
      <input className="input" aria-label="Name der Auswertung" required maxLength={100}
        value={name} disabled={aktiv} onChange={e => setName(e.target.value)} />
      <button className="btn primary" disabled={aktiv || !name.trim()}>
        {aktiv ? 'Speichert …' : 'Auswertung speichern'}
      </button>
      {meldung && <span role="status">{meldung}</span>}
    </form>
  );
}

function Kennzahlen({ k }) {
  const ring = Object.entries(k.anzahl_je_klasse).map(([name, value]) => ({ name, value }));
  const verlauf = k.verlauf;
  const g = k.gewichtung;
  return (
    <>
      <Testhinweis daten={k} />
      <Speichern daten={k} />
      {k.aktualitaet.status === 'veraltet' && <p className="pill hinweis">Nachrichtendaten veraltet</p>}
      {k.score.gesamt == null ? <p role="status">Keine Daten im Zeitraum</p> : <>
        <div className="grid kpis">
          <Karte>
            <div className="card-head"><span className="lbl">Gesamt-Sentiment</span></div>
            <div className="big" style={{ color: k.wenig_daten ? 'var(--muted)' : undefined }}>{k.score.gesamt} / 100</div>
            {k.wenig_daten && <span className="pill hinweis">Weniger als fünf Meldungen</span>}
            <div className="scale"><span style={{ left: k.score.gesamt + '%' }} /></div>
            <p className="lbl">
              {k.skala.min} = negativ · {k.skala.neutral} = neutral · {k.skala.max} = positiv<br />
              {k.score.kurse == null ? 'Keine Kurse · nur Nachrichten' :
                'Nachrichten ' + prozent(g.nachrichten) + ' · Kurse ' + prozent(g.kurse)}<br />
              Halbwertszeit {g.halbwertszeit_tage} Tage<br />
              Stand {zeit(k.aktualitaet.letzter_import)}<br />
              Letzte Nachricht {zeit(k.aktualitaet.letzte_nachricht)}
            </p>
          </Karte>
          <Karte>
            <div className="lbl">Analysierte Meldungen</div>
            <div className="big">{k.anzahl}</div>
          </Karte>
          <Karte>
            <div className="lbl">Verteilung</div>
            <div className="stack">
              {ring.map(({ name, value }) => <span key={name} style={{ width: value / k.anzahl * 100 + '%', background: FARBEN[name] }} />)}
            </div>
            <div className="row">
              {ring.map(({ name }) => <Klasse key={name} klasse={name}>{prozent(k.verteilung[name])} {name}</Klasse>)}
            </div>
          </Karte>
          <Karte>
            <div className="lbl">Stimmungstrend</div>
            <div className="big">{k.trend == null ? '–' : vorzeichen(k.trend, 1) + ' Pkt.'}</div>
            <p className="lbl">Gesamt-Score Ende minus Anfang des Zeitraums</p>
          </Karte>
        </div>
        <div className="grid cols">
          <Karte titel="Sentiment-Verlauf" className="span2">
            {!verlauf.length ? <p>Keine Tageswerte verfügbar.</p> : <Verlaufsdiagramm daten={verlauf} />}
          </Karte>
          <Karte titel="Nachrichten-Stimmung">
            <Klassenring anzahl={k.anzahl_je_klasse} />
          </Karte>
        </div>
      </>}
    </>
  );
}
