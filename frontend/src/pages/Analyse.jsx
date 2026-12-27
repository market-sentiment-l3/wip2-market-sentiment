import { useState } from 'react';
import { Karte, Klasse, Seitenkopf, Tabelle } from '../components/Bausteine.jsx';
import { lexikon } from '../data/beispieldaten.js';

export default function Analyse() {
  const [suche, setSuche] = useState('');
  const treffer = lexikon.filter((l) => l.begriff.includes(suche.trim().toLowerCase()));

  return (
    <>
      <Seitenkopf titel="Sentiment-Analyse" text="Wie der Score entsteht: Verfahren, Skala, Gewichtung, Lexikon" />

      <div className="grid cols">
        <Karte titel="1 · So wird eine Nachricht bewertet">
          <ol className="schritte">
            <li>Überschrift (doppelt) und Zusammenfassung verbinden</li>
            <li>In Wörter zerlegen, Stoppwörter entfernen</li>
            <li>Mit Lexikon vergleichen: +1 positiv, −1 negativ</li>
            <li>Verneinung in den 3 Wörtern davor dreht das Vorzeichen</li>
            <li>s = (P − N) / (P + N + 2)</li>
            <li>positiv &gt; 0,05 · negativ &lt; −0,05 · sonst neutral</li>
          </ol>
          <div className="box">
            <b>Rechenbeispiel</b>
            <p>Zwei positive Treffer und ein negativer Treffer:</p>
            <p className="mono">(2 − 1) / (2 + 1 + 2) = 0,20 → positiv</p>
          </div>
        </Karte>
        <Karte titel="2 · Skala und Gewichtung">
          <div className="scale" />
          <div className="row between lbl"><span>0 negativ</span><span>50 neutral</span><span>100 positiv</span></div>
          <p>
            Gesamt-Score = <b>0,8 × Nachrichten</b> + <b>0,2 × Kurs</b><br />
            Neuere Nachrichten zählen stärker (Halbwertszeit 7 Tage)<br />
            Unter 5 Nachrichten: Score ausgegraut („wenig Daten“)
          </p>
        </Karte>
        <Karte titel="3 · Kalibrierung">
          <div className="big">– %</div>
          <b>Noch offen</b>
          <span className="lbl">Übereinstimmung mit 50 von Hand bewerteten Schlagzeilen. Wird vor der Vorabversion ermittelt.</span>
        </Karte>
      </div>

      <Karte>
        <div className="card-head">
          <h2>Lexikon durchsuchen</h2>
          <div className="row">
            <label className="lbl" htmlFor="lex">Suche</label>
            <input id="lex" className="input" placeholder="z. B. profit" value={suche} onChange={(e) => setSuche(e.target.value)} />
          </div>
        </div>
        <Tabelle label="Lexikon">
          <table>
            <thead><tr><th>Begriff</th><th>Polarität</th><th>Herkunft</th></tr></thead>
            <tbody>
              {treffer.map((l) => (
                <tr key={l.begriff}>
                  <td>{l.begriff}</td>
                  <td><Klasse klasse={l.polaritaet > 0 ? 'positiv' : 'negativ'}>{l.polaritaet > 0 ? '+1' : '−1'}</Klasse></td>
                  <td className="lbl">{l.herkunft}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tabelle>
        {!treffer.length && <p role="status">Kein Eintrag gefunden.</p>}
        <span className="lbl">{treffer.length} von {lexikon.length} Beispieleinträgen · Quelle: Loughran-McDonald Master Dictionary</span>
      </Karte>
    </>
  );
}
