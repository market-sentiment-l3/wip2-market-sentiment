import { Karte, Kennzahl, Klasse, Seitenkopf, vorzeichen, zahl } from '../components/Bausteine.jsx';
import { Kursdiagramm, Tagesbalken } from '../components/Diagramme.jsx';
import Filterleiste from '../components/Filterleiste.jsx';
import { kursverlauf } from '../data/beispieldaten.js';

export default function Marktdaten() {
  const letzter = kursverlauf.at(-1);
  const veraenderung = letzter.index - 100;

  return (
    <>
      <Seitenkopf titel="Marktdaten" text="Kursverlauf und Kursveränderung · Quelle Alpha Vantage" />
      <Filterleiste />

      <div className="grid kpis">
        <Kennzahl label="Schlusskurs" wert="–">
          <span className="lbl">Die Beispieldaten enthalten nur einen Index, keinen Kurs in einer Währung.</span>
        </Kennzahl>
        <Kennzahl label="Kursveränderung im Zeitraum" wert={vorzeichen(veraenderung, 1)} einheit="%" ton={veraenderung < 0 ? 'neg' : 'pos'} />
        <Kennzahl label="Kurs-Score (Momentum)" wert={84} einheit="/ 100">
          <span className="lbl">±10 % Kursänderung = Extremwert</span>
        </Kennzahl>
        <Kennzahl label="Datenstand">
          <div><Klasse klasse="positiv">aktuell</Klasse></div>
          <span className="lbl">werktags 22:15 UTC</span>
        </Kennzahl>
      </div>

      <div className="grid cols">
        <Karte titel="Kursverlauf als Index (Start = 100)" className="span2">
          <p className="lbl">Indexstand {zahl(letzter.index, 2)} Punkte · x-Achse: Handelstag im Zeitraum</p>
          <Kursdiagramm daten={kursverlauf} feld="index" name="Index (Punkte)" />
        </Karte>

        <Karte titel="Tagesveränderung in %">
          <p className="lbl">Letzter Handelstag {vorzeichen(letzter.aenderung, 1)} %</p>
          <Tagesbalken daten={kursverlauf} />
        </Karte>
      </div>

      <Karte titel="Korrelation Sentiment ↔ Kurs (Folgetag)" tag="Optional">
        <div className="row"><b className="wertpapier">r = 0,31</b><Klasse klasse="neutral">mittel · 21 Wertepaare</Klasse></div>
        <span className="lbl">Korrelation bedeutet keine Ursache und keine Prognose.</span>
      </Karte>
    </>
  );
}
