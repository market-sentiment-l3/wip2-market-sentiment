// Fiktive Beispieldaten für das Grundgerüst.
// Werden später durch die Antworten der API ersetzt (siehe Pflichtenheft Kap. 8).

export const wertpapiere = [
  { ticker: 'NVDA', name: 'NVIDIA Corp.', art: 'Aktie', markt: 'NASDAQ', score: 63, datenstand: 'aktuell' },
  { ticker: 'MSFT', name: 'Microsoft Corp.', art: 'Aktie', markt: 'NASDAQ', score: 58, datenstand: 'aktuell' },
  { ticker: 'SAP', name: 'SAP SE (US-Listing)', art: 'Aktie', markt: 'NYSE', score: 54, datenstand: 'aktuell' },
  { ticker: 'SPY', name: 'SPDR S&P 500 ETF', art: 'ETF', markt: 'NYSE Arca', score: 51, datenstand: 'veraltet' },
  { ticker: 'TSLA', name: 'Tesla Inc.', art: 'Aktie', markt: 'NASDAQ', score: 38, datenstand: 'aktuell' },
];

export const kennzahlen = {
  ticker: 'NVDA',
  zeitraum: '03.11.–02.12.2026',
  gesamtScore: 63,
  meldungen: 412,
  trend: 4.2,
  verteilung: { positiv: 46, neutral: 31, negativ: 23 },
  anzahl: { positiv: 190, neutral: 127, negativ: 95 },
  stand: '02.12.2026, 23:07',
};

// Verlauf über 30 Tage: Gesamt-, Nachrichten- und Kurs-Score (0–100)
const news = [53, 55, 57, 52, 58, 61, 57, 64, 65, 59, 67, 70, 66, 69, 72, 73];
const kurs = [45, 46, 49, 47, 51, 53, 50, 55, 56, 54, 57, 59, 58, 60, 61, 62];
const start = new Date(2026, 10, 3); // 03.11.2026
export const verlauf = news.map((n, i) => {
  const d = new Date(start);
  d.setDate(start.getDate() + i * 2);
  return {
    tag: `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`,
    nachrichten: n,
    kurse: kurs[i],
    gesamt: Math.round((0.8 * n + 0.2 * kurs[i]) * 10) / 10,
  };
});

// treffer und rechnung heißen wie in GET /api/nachrichten/{id} (docs/api.md). Treffer in der Überschrift zählen doppelt.
const treffer = (begriff, polaritaet, verneint = false) => [{ begriff, polaritaet, verneint, feld: 'titel', gewicht: 2 }];
const POSITIV = { klasse: 'positiv', wert: 0.5, rechnung: { positiv: 2, negativ: 0, formel: '(2 - 0) / (2 + 0 + 2) = 0.5' } };
const NEGATIV = { klasse: 'negativ', wert: -0.5, rechnung: { positiv: 0, negativ: 2, formel: '(0 - 2) / (0 + 2 + 2) = -0.5' } };
const NEUTRAL = { klasse: 'neutral', wert: 0, rechnung: { positiv: 0, negativ: 0, formel: '(0 - 0) / (0 + 0 + 2) = 0' }, treffer: [] };

export const nachrichten = [
  { id: 1, zeit: '02.12. 21:40', ticker: 'NVDA', titel: 'Nvidia posts record revenue as data center demand surges', quelle: 'Reuters', ...POSITIV, treffer: treffer('record revenue', 1) },
  { id: 2, zeit: '02.12. 18:12', ticker: 'NVDA', titel: 'Analysts see no profit warning ahead of earnings', quelle: 'Finnhub', ...POSITIV, treffer: treffer('profit warning', -1, true) },
  { id: 3, zeit: '02.12. 14:03', ticker: 'NVDA', titel: 'Chip export rules remain unchanged, says ministry', quelle: 'CNBC (RSS)', ...NEUTRAL },
  { id: 4, zeit: '01.12. 22:30', ticker: 'NVDA', titel: 'Supply constraints weigh on next-quarter outlook', quelle: 'Bloomberg', ...NEGATIV, treffer: treffer('constraints', -1) },
  { id: 5, zeit: '01.12. 16:55', ticker: 'NVDA', titel: 'Nvidia shares slip after broad tech selloff', quelle: 'MarketWatch', ...NEGATIV, treffer: treffer('slip', -1), unvollstaendig: true },
  { id: 6, zeit: '01.12. 09:20', ticker: 'NVDA', titel: 'New AI partnership announced with European cloud firm', quelle: 'TEST', ...POSITIV, treffer: treffer('partnership', 1), test: true },
  { id: 7, zeit: '30.11. 19:44', ticker: 'NVDA', titel: 'Market closes flat ahead of jobs report', quelle: 'Finnhub', ...NEUTRAL },
  { id: 8, zeit: '30.11. 11:05', ticker: 'NVDA', titel: 'Investors upbeat on strong guidance', quelle: 'Reuters', ...POSITIV, treffer: treffer('strong', 1) },
];

// Kursverlauf als Index (Start = 100), weil echte Kurse erst über die API kommen
const tagesaenderung = [1.2, -0.8, 0.4, 2.1, -1.5, 0.9, 1.6, -0.3, 0.7, -2.0, 1.1, 0.5, 1.8, -0.6, 0.9, 2.4, -1.1, 0.3, 1.4, 0.6];
let index = 100;
export const kursverlauf = tagesaenderung.map((p, i) => {
  index = Math.round(index * (1 + p / 100) * 100) / 100;
  return { tag: i + 1, index, aenderung: p };
});

export const lexikon = [
  { begriff: 'record revenue', polaritaet: 1, herkunft: 'projekteigene Liste' },
  { begriff: 'beats', polaritaet: 1, herkunft: 'projekteigene Liste' },
  { begriff: 'strong', polaritaet: 1, herkunft: 'Loughran-McDonald' },
  { begriff: 'profit warning', polaritaet: -1, herkunft: 'projekteigene Liste' },
  { begriff: 'decline', polaritaet: -1, herkunft: 'Loughran-McDonald' },
  { begriff: 'lawsuit', polaritaet: -1, herkunft: 'Loughran-McDonald' },
];

export const auswertungen = [
  { id: 1, name: 'NVDA Dezember', ticker: 'NVDA', zeitraum: '03.11.–02.12.2026', score: 63.4, meldungen: 412, positiv: 46, negativ: 23, trend: 4.2, verfahren_version: '1.0' },
  { id: 2, name: 'NVDA November', ticker: 'NVDA', zeitraum: '04.10.–02.11.2026', score: 56.1, meldungen: 358, positiv: 39, negativ: 29, trend: 1.8, verfahren_version: '1.0' },
  { id: 3, name: 'TSLA nach Quartalszahlen', ticker: 'TSLA', zeitraum: '20.10.–26.10.2026', score: 41.8, meldungen: 96, positiv: 28, negativ: 41, trend: -3.1, verfahren_version: '1.0' },
  { id: 4, name: 'SPY Wochenblick', ticker: 'SPY', zeitraum: '25.11.–02.12.2026', score: 51.0, meldungen: 74, positiv: 33, negativ: 31, trend: 0.0, verfahren_version: '1.0' },
];

export const regeln = [
  { id: 1, text: 'TSLA unter 40', zustand: 'ausgelöst' },
  { id: 2, text: 'NVDA über 70', zustand: 'aktiv' },
];
