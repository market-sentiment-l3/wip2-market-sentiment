// Erzeugt nachrichten.csv und kurse.csv mit frei erfundenen Beispieldaten (MS-82, LF-25).
// Der Zufall hat einen festen Startwert: Jeder Lauf erzeugt genau dieselben Dateien.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const VON = '2026-10-01';
export const BIS = '2027-02-05'; // Abgabe des Projekts

// US-Börsenfeiertage im Zeitraum
const FEIERTAGE = new Set(['2026-11-26', '2026-12-25', '2027-01-01', '2027-01-18']);

// proTag: Nachrichten je Tag · stimmung: Anteil positiv und negativ, der Rest ist neutral
// anker: Kurse beginnen bei 100, damit sie niemand mit echten Kursen verwechselt
const WERTPAPIERE = [
  { ticker: 'NVDA', name: 'Nvidia', proTag: 1.5, stimmung: [0.48, 0.22], anker: { [VON]: 100, [BIS]: 118 } },
  { ticker: 'MSFT', name: 'Microsoft', proTag: 0.9, stimmung: [0.42, 0.22], anker: { [VON]: 100, [BIS]: 106 } },
  // Testfall T-23: vom 01.12. bis 30.12.2026 genau +10 %
  { ticker: 'SAP', name: 'SAP', proTag: 0.9, stimmung: [0.36, 0.28], anker: { [VON]: 96, '2026-12-01': 100, '2026-12-30': 110, [BIS]: 108 } },
  { ticker: 'SPY', name: 'S&P 500', proTag: 0.5, stimmung: [0.33, 0.31], anker: { [VON]: 100, [BIS]: 101 } },
  { ticker: 'TSLA', name: 'Tesla', proTag: 1.2, stimmung: [0.25, 0.45], anker: { [VON]: 100, [BIS]: 88 } },
];

// Nur allgemeine Marktaussagen, keine erfundenen Vorwürfe gegen echte Firmen
const TEXTE = {
  positiv: [
    ['{n} gains as analysts turn more optimistic', 'Several analysts describe a strong start to the quarter.'],
    ['Investors upbeat on strong {n} outlook', 'The outlook improved compared with the previous quarter.'],
    ['{n} rises after better than expected figures', 'The figures were stronger than expected.'],
    ['{n} beats expectations in fictional survey', 'Survey participants report improved confidence.'],
    ['Strong demand lifts {n}', 'Demand improved in most regions.'],
    ['{n} reaches highest level in weeks on positive mood', 'Traders point to improving sentiment.'],
    ['Improved forecast supports {n}', 'The new forecast is better than the previous one.'],
  ],
  neutral: [
    ['{n} little changed ahead of jobs report', 'Trading volume was in line with the average.'],
    ['{n} trades sideways in quiet session', 'There was no major news during the session.'],
    ['What to know about {n} this week', 'An overview of the dates for the coming days.'],
    ['{n} in focus as new quarter begins', 'The next figures are due later in the quarter.'],
    ['Analysts keep their view on {n} unchanged', 'The average rating remains the same.'],
    ['{n} closes flat', 'The closing price was close to the previous day.'],
  ],
  negativ: [
    ['{n} slips after broad market selloff', 'The decline affected most sectors.'],
    ['Weak demand weighs on {n} outlook', 'Analysts expect a weaker quarter.'],
    ['{n} falls as investors turn cautious', 'Concerns about slowing growth put pressure on prices.'],
    ['{n} misses expectations in fictional survey', 'Survey participants report declining confidence.'],
    ['Lower forecast puts {n} under pressure', 'The new forecast is worse than the previous one.'],
    ['{n} extends losses in volatile session', 'Volatility increased towards the end of the session.'],
  ],
};
const QUELLEN = ['Beispiel News', 'Muster Finance', 'Demo Wire'];

// Einzelfälle für die Abnahmetests und für die Anzeige
const EINZELFAELLE = [
  ['NVDA', 'Record revenue at Nvidia as data center demand surges', 'Revenue reached a new record in this fictional report.', 'Beispiel News', '2026-12-02T21:40:00Z', 'fall-t17', 'en'],
  ['MSFT', 'No profit warning expected from Microsoft', 'Analysts do not expect a change to the forecast.', 'Demo Wire', '2026-12-02T18:12:00Z', 'fall-t18', 'en'],
  ['SPY', 'S&P 500 hits record', 'The index closed at a record high in this fictional report.', 'Muster Finance', '2026-12-03T21:15:00Z', 'fall-t13', 'en'],
  // Eine Nachricht zu zwei Wertpapieren: gleiche URL, zwei Datensätze (LF-08)
  ['NVDA', 'Nvidia and Microsoft expand cloud partnership', 'Both companies plan further cooperation in this fictional report.', 'Beispiel News', '2026-12-08T14:30:00Z', 'fall-zwei-wertpapiere', 'en'],
  ['MSFT', 'Nvidia and Microsoft expand cloud partnership', 'Both companies plan further cooperation in this fictional report.', 'Beispiel News', '2026-12-08T14:30:00Z', 'fall-zwei-wertpapiere', 'en'],
  // Unvollständig: Zusammenfassung, Quelle oder URL fehlt (LF-10)
  ['TSLA', 'Tesla shares steady before the weekend', '', 'Demo Wire', '2026-12-11T19:05:00Z', 'fall-ohne-zusammenfassung', 'en'],
  ['SAP', 'SAP publishes dates for the coming year', 'The calendar lists the most important dates.', '', '2026-12-14T09:20:00Z', 'fall-ohne-quelle', 'en'],
  ['NVDA', 'Nvidia presents at technology conference', 'The presentation is part of a regular event.', 'Muster Finance', '2026-12-15T16:00:00Z', '', 'en'],
  // Deutsch: wird gespeichert, aber vom englischen Lexikon nicht bewertet (LF-08, LF-11)
  ['SAP', 'SAP startet freundlich in die Handelswoche', 'Der Handel verlief insgesamt ruhig.', 'Beispiel News', '2026-12-07T08:30:00Z', 'fall-deutsch', 'de'],
];

function zufallsgenerator(startwert) { // mulberry32
  let a = startwert;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function alleTage() {
  const tage = [];
  for (const d = new Date(`${VON}T00:00:00Z`); d <= new Date(`${BIS}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    tage.push(d.toISOString().slice(0, 10));
  }
  return tage;
}

const wochentag = (tag) => new Date(`${tag}T00:00:00Z`).getUTCDay();
export const istHandelstag = (tag) => wochentag(tag) % 6 !== 0 && !FEIERTAGE.has(tag);

// Zufällige Schwankung zwischen den Ankern, die Anker selbst werden genau getroffen
function kurse(zufall) {
  const tage = alleTage().filter(istHandelstag);
  const zeilen = [];
  for (const { ticker, anker } of WERTPAPIERE) {
    const punkte = Object.entries(anker).map(([tag, kurs]) => [tage.indexOf(tag), kurs]);
    for (let p = 0; p < punkte.length - 1; p++) {
      const [i0, k0] = punkte[p];
      const [i1, k1] = punkte[p + 1];
      const weg = [0];
      for (let i = i0 + 1; i <= i1; i++) weg.push(weg.at(-1) + (zufall() - 0.5) * 0.045);
      const letzter = p === punkte.length - 2;
      for (let i = i0; i < i1 + (letzter ? 1 : 0); i++) {
        const t = (i - i0) / (i1 - i0);
        const kurs = Math.exp(Math.log(k0) + (Math.log(k1) - Math.log(k0)) * t + weg[i - i0] - weg.at(-1) * t);
        zeilen.push([ticker, tage[i], kurs.toFixed(2)]);
      }
    }
  }
  return zeilen;
}

function nachrichten(zufall) {
  const zeilen = [];
  let nummer = 0;
  alleTage().forEach((tag, tagNr) => {
    for (const { ticker, name, proTag, stimmung: [pos, neg] } of WERTPAPIERE) {
      const erwartet = proTag * (wochentag(tag) % 6 === 0 ? 0.5 : 1.2);
      const anzahl = Math.floor(erwartet) + (zufall() < erwartet % 1 ? 1 : 0);
      const welle = 0.15 * Math.sin(tagNr / 9 + ticker.charCodeAt(0)); // Stimmung schwankt über Wochen
      const benutzt = new Set();
      while (benutzt.size < anzahl) {
        const z = zufall();
        const klasse = z < pos + welle ? 'positiv' : z > 1 - neg + welle ? 'negativ' : 'neutral';
        const [titel, text] = TEXTE[klasse][Math.floor(zufall() * TEXTE[klasse].length)];
        if (benutzt.has(titel)) continue; // gleiche Schlagzeile am selben Tag wäre ein Duplikat
        benutzt.add(titel);
        const minute = Math.floor(zufall() * 1440);
        const zeit = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
        zeilen.push([ticker, titel.replace('{n}', name), text, QUELLEN[Math.floor(zufall() * QUELLEN.length)],
          `${tag}T${zeit}:00Z`, String(++nummer).padStart(4, '0'), 'en']);
      }
    }
  });
  return [...zeilen, ...EINZELFAELLE]
    .map(([ticker, titel, text, quelle, zeit, id, sprache]) =>
      [ticker, `[TEST] ${titel}`, text, quelle, zeit, id && `https://example.org/testdaten/${id}`, sprache])
    .sort((a, b) => a[4].localeCompare(b[4]) || a[0].localeCompare(b[0]));
}

const feld = (wert) => (/[",\n]/.test(wert) ? `"${wert.replaceAll('"', '""')}"` : wert);
const csv = (kopf, zeilen) => [kopf, ...zeilen].map((z) => z.map(feld).join(',')).join('\n') + '\n';

export function erzeuge() {
  return {
    'nachrichten.csv': csv(['ticker', 'headline', 'summary', 'source', 'datetime', 'url', 'sprache'], nachrichten(zufallsgenerator(82))),
    'kurse.csv': csv(['ticker', 'handelstag', 'schlusskurs'], kurse(zufallsgenerator(25))),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const [datei, inhalt] of Object.entries(erzeuge())) {
    writeFileSync(new URL(datei, import.meta.url), inhalt);
    console.log(`${datei}: ${inhalt.split('\n').length - 2} Zeilen`);
  }
}
