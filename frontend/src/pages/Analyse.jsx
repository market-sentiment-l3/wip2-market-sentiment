import { useState } from 'react';
import { Karte, Klasse, Seitenkopf, Tabelle } from '../components/Bausteine.jsx';
import { lexikon } from '../data/beispieldaten.js';

export default function Analyse() {
  const [suche, setSuche] = useState('');
  const treffer = lexikon.filter((l) => l.begriff.includes(suche.toLowerCase()));

  return (
    <>
      <Seitenkopf titel="Sentiment-Analyse" text="Wie der Score entsteht: Verfahren, Skala, Gewichtung, Lexikon" />

      <div className="grid cols">
        <Karte titel="So wird eine Nachricht bewertet" tag="LF-11">
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.7 }}>
            <li>Überschrift (doppelt) und Zusammenfassung verbinden</li>
            <li>In Wörter zerlegen, Stoppwörter entfernen</li>
            <li>Mit Lexikon vergleichen: +1 positiv, −1 negativ</li>
            <li>Verneinung in den 3 Wörtern davor dreht das Vorzeichen</li>
            <li>s = (P − N) / (P + N + 2)</li>
            <li>Beispiel mit P = 2 und N = 1 ergibt 1 / 5 = 0,20.</li>
            <li>positiv &gt; 0,05 · negativ &lt; −0,05 · sonst neutral</li>
          </ol>
        </Karte>
        <Karte titel="Skala und Gewichtung" tag="LF-14">
          <div className="scale" />
          <div className="row between lbl"><span>0 negativ</span><span>50 neutral</span><span>100 positiv</span></div>
          <p style={{ fontSize: 14, lineHeight: 1.7 }}>
            Gesamt-Score = <b>0,8 × Nachrichten</b> + <b>0,2 × Kurs</b><br />
            Neuere Nachrichten zählen stärker (Halbwertszeit 7 Tage)<br />
            Unter 5 Nachrichten: Score ausgegraut („wenig Daten“)
          </p>
        </Karte>
        <Karte titel="Kalibrierung" tag="LF-11">
          <div className="big" style={{ fontSize: 36 }}>– %</div>
          <span className="lbl">Übereinstimmung mit 50 von Hand bewerteten Schlagzeilen. Wird vor der Vorabversion ermittelt.</span>
        </Karte>
      </div>

      <Karte>
        <div className="card-head">
          <h2>Lexikon durchsuchen</h2>
          <div className="row">
            <label className="lbl" htmlFor="lex">Suche</label>
            <input id="lex" className="input" placeholder="z. B. profit" value={suche} onChange={(e) => setSuche(e.target.value)} />
            <span className="tag">Soll · LF-26/27</span>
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
        <span className="lbl">{treffer.length} von {lexikon.length} Beispieleinträgen · Quelle: Loughran-McDonald Master Dictionary</span>
      </Karte>
    </>
  );
}
