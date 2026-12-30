import { Link } from 'react-router-dom';
import { useFilter } from '../FilterContext.jsx';
import { ApiStatus, Karte, Kennzahl, Klasse, Seitenkopf, klasseVonScore, vorzeichen } from '../components/Bausteine.jsx';
import { FARBEN, Klassenring, Verlaufsdiagramm } from '../components/Diagramme.jsx';
import Filterleiste from '../components/Filterleiste.jsx';
import { kennzahlen, nachrichten, verlauf, wertpapiere } from '../data/beispieldaten.js';

const ANALYSEWEG = [
  ['1 · Nachrichten erfassen', 'Finnhub, RSS · 2× täglich'],
  ['2 · Bewerten', 'Loughran-McDonald-Lexikon · Version 1.0'],
  ['3 · Zu Score verdichten', '0–100 · Halbwertszeit 7 Tage'],
  ['4 · Mit Kursen kombinieren', 'Alpha Vantage · 80 % News / 20 % Kurs'],
];

export default function Dashboard() {
  const { ticker, liste } = useFilter();
  const k = kennzahlen;
  const wertpapier = wertpapiere.find((w) => w.ticker === k.ticker);

  return (
    <>
      <Seitenkopf titel="Dashboard" text="Stimmung, Verlauf und Meldungen auf einen Blick" />
      <Filterleiste />

      <div className="row between">
        <div>
          <strong className="wertpapier">{k.ticker} · {wertpapier.name}</strong>
          <p className="lbl">{k.zeitraum} · Stand {k.stand}</p>
        </div>
        <div className="row">
          <span className="lbl" id="speichern-hinweis">Speichern folgt mit der API-Anbindung.</span>
          <button type="button" className="btn" disabled aria-describedby="speichern-hinweis">Auswertung speichern</button>
        </div>
      </div>
      {liste.daten && ticker !== k.ticker && (
        <p className="notice" role="status">
          {ticker ? `Ausgewählt ist ${ticker}.` : 'Es ist kein Wertpapier ausgewählt.'} Beispielwerte gibt es bisher nur für {k.ticker}, sie stehen unten.
        </p>
      )}

      <div className="grid kpis">
        <Kennzahl label="Gesamt-Sentiment" wert={k.gesamtScore} einheit="/ 100">
          <div className="scale"><span style={{ left: `${k.gesamtScore}%` }} /></div>
          <p className="lbl">
            0 = negativ · 50 = neutral · 100 = positiv<br />
            Nachrichten 80 % · Kurse 20 % · Halbwertszeit 7 Tage
          </p>
        </Kennzahl>
        <Kennzahl label="Analysierte Meldungen" wert={k.meldungen}>
          <p className="lbl">im Zeitraum {k.zeitraum}</p>
        </Kennzahl>
        <Kennzahl label="Verteilung">
          <div className="stack">
            {Object.entries(k.verteilung).map(([name, p]) => (
              <span key={name} style={{ width: `${p}%`, background: FARBEN[name] }} />
            ))}
          </div>
          <div className="row">
            {Object.entries(k.verteilung).map(([name, p]) => (
              <Klasse key={name} klasse={name}>{p} % {name}</Klasse>
            ))}
          </div>
        </Kennzahl>
        <Kennzahl label="Stimmungstrend" wert={vorzeichen(k.trend, 1)} einheit="Punkte" ton={k.trend < 0 ? 'neg' : 'pos'}>
          <p className="lbl">Gesamt-Score Ende minus Anfang des Zeitraums</p>
        </Kennzahl>
      </div>

      <div className="grid cols">
        <Karte titel="Sentiment-Verlauf" className="span2">
          <Verlaufsdiagramm daten={verlauf} />
        </Karte>
        <Karte titel="Nachrichten-Stimmung">
          <Klassenring anzahl={k.anzahl} />
        </Karte>
      </div>

      <div className="grid cols">
        <Karte className="span2">
          <div className="card-head"><h2>Nachrichtenanalyse</h2><Link to="/nachrichten">Alle Nachrichten →</Link></div>
          <ul className="liste">
            {nachrichten.slice(0, 5).map((n) => (
              <li key={n.id} className="meldung">
                <Klasse klasse={n.klasse} />
                <div>{n.titel}<div className="lbl">{n.quelle} · {n.zeit}</div></div>
                <b>{vorzeichen(n.wert)}</b>
              </li>
            ))}
          </ul>
        </Karte>
        <Rangliste />
      </div>

      <Karte titel="Datenquellen & Analyseweg">
        <div className="grid weg">
          {ANALYSEWEG.map(([titel, text]) => (
            <div key={titel} className="box"><b>{titel}</b><p className="lbl">{text}</p></div>
          ))}
        </div>
        <Link to="/analyse">Mehr zur Methodik →</Link>
      </Karte>
    </>
  );
}

// Beobachtete Wertpapiere nach Score. Ein Klick wählt das Wertpapier für alle Seiten aus.
function Rangliste() {
  const { ticker, art, setArt, setTicker, beobachtet, liste } = useFilter();
  // Die Scores sind noch Beispielwerte, bis MS-44 die Rangliste der API lädt.
  const rang = beobachtet
    .map((w) => ({ ...w, score: wertpapiere.find((b) => b.ticker === w.ticker)?.score ?? null }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  function waehlen(w) {
    if (art !== 'Alle' && art !== w.art) setArt('Alle');
    setTicker(w.ticker);
  }

  return (
    <Karte titel="Beobachtungsliste nach Score">
      <ApiStatus anfrage={liste} />
      {liste.daten?.length === 0 && <p>Deine Beobachtungsliste ist leer. <Link to="/wertpapiere">Wertpapier hinzufügen</Link></p>}
      {rang.map((w) => (
        <button type="button" key={w.ticker} className="rang" aria-pressed={w.ticker === ticker}
          aria-label={`${w.ticker} auswählen, Score ${w.score ?? 'fehlt'}`} onClick={() => waehlen(w)}>
          <b>{w.ticker}</b>
          <span className="rang-balken">{w.score != null && <span style={{ width: `${w.score}%`, background: FARBEN[klasseVonScore(w.score)] }} />}</span>
          <span>{w.score ?? '–'}</span>
        </button>
      ))}
    </Karte>
  );
}
