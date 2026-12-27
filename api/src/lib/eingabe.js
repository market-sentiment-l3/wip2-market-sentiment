// Prüft Eingaben aus der Anfrage. Ungültige Werte werden zu 400 UNGUELTIGE_EINGABE.
import { ApiFehler } from './fehler.js';

const INT_MAX = 2_147_483_647; // größter Wert der Spalte INT
const TAG_MS = 86_400_000;
const MAX_TAGE = 365;

export function ungueltig(meldung) {
  return new ApiFehler(400, 'UNGUELTIGE_EINGABE', meldung);
}

/** Liest den Inhalt der Anfrage als JSON-Objekt. */
export async function leseJson(request) {
  const daten = await request.json().catch(() => undefined);
  if (daten === null || typeof daten !== 'object' || Array.isArray(daten)) {
    throw ungueltig('Der Inhalt der Anfrage ist kein gültiges JSON-Objekt.');
  }
  return daten;
}

/** Prüft eine ID aus JSON (Zahl). Bei BIGINT-Spalten (nachricht_id) max = Number.MAX_SAFE_INTEGER angeben. */
export function pruefeId(wert, name, max = INT_MAX) {
  if (!Number.isInteger(wert) || wert < 1 || wert > max) {
    throw ungueltig(`${name} muss eine positive ganze Zahl sein.`);
  }
  return wert;
}

/** Prüft eine ID aus der Adresse (Text). */
export function pruefePfadId(text, name, max) {
  return pruefeId(/^\d+$/.test(text ?? '') ? Number(text) : NaN, name, max);
}

function pruefeTag(text, name) {
  const tag = /^[1-9]\d{3}-\d{2}-\d{2}$/.test(text ?? '') ? new Date(`${text}T00:00:00Z`) : new Date(NaN);
  // Der Vergleich findet Tage, die es nicht gibt: JavaScript macht aus dem 30.02. den 02.03.
  if (Number.isNaN(tag.getTime()) || tag.toISOString().slice(0, 10) !== text) {
    throw ungueltig(`${name} muss ein gültiges Datum im Format JJJJ-MM-TT sein.`);
  }
  return tag;
}

/** Prüft den Zeitraum (LF-17): beide Tage gültig, von nicht nach bis, höchstens 365 Tage mit beiden Grenzen. */
export function pruefeZeitraum(von, bis) {
  const tage = (pruefeTag(bis, 'bis') - pruefeTag(von, 'von')) / TAG_MS + 1;
  if (tage < 1) throw ungueltig('Das Startdatum darf nicht nach dem Enddatum liegen.');
  if (tage > MAX_TAGE) throw ungueltig(`Der Zeitraum darf höchstens ${MAX_TAGE} Tage lang sein.`);
  return { von, bis };
}

/** Prüft einen Ticker. Ob es ihn gibt, prüft holeWertpapier(). */
export function pruefeTicker(wert) {
  const ticker = typeof wert === 'string' ? wert.trim() : '';
  if (!ticker) throw ungueltig('Bitte wähle ein Wertpapier aus.');
  return ticker;
}

/** Liest wertpapier, von und bis aus der Adresse (gemeinsame Parameter in docs/api.md). */
export function leseAuswahl(request) {
  const { query } = request;
  return { ticker: pruefeTicker(query.get('wertpapier')), ...pruefeZeitraum(query.get('von'), query.get('bis')) };
}
