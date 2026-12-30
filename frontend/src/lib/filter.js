function kalendertag(tag) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tag)) return false;
  const datum = new Date(tag);
  return Number.isFinite(datum.getTime()) && datum.toISOString().startsWith(tag);
}

export function zeitraumFehler(von, bis) {
  if (!kalendertag(von) || !kalendertag(bis)) return 'Bitte beide Daten gültig eingeben.';
  if (von > bis) return 'Das Startdatum darf nicht nach dem Enddatum liegen.';
  // ISO-Datumswerte werden in UTC verglichen. Beide Grenztage zählen mit.
  if ((Date.parse(bis) - Date.parse(von)) / 86400000 + 1 > 365) {
    return 'Bitte höchstens 365 Kalendertage einschließlich Start- und Enddatum auswählen.';
  }
  return '';
}

export function leseFilter(suche) {
  const p = new URLSearchParams(suche);
  const art = p.get('art');
  const von = p.get('von');
  const bis = p.get('bis');
  return {
    art: ['Aktie', 'ETF', 'Index'].includes(art) ? art : 'Alle',
    ticker: p.get('ticker') || null,
    bereich: von === null && bis === null ? null : {
      tage: null, von: kalendertag(von) ? von : '', bis: kalendertag(bis) ? bis : '',
    },
  };
}
