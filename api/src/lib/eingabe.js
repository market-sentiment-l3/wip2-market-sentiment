// Prüft Eingaben aus der Anfrage. Ungültige Werte werden zu 400 UNGUELTIGE_EINGABE.
import { ApiFehler } from './fehler.js';

const INT_MAX = 2_147_483_647; // größter Wert der Spalte INT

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

/** Prüft eine ID aus JSON (Zahl). */
export function pruefeId(wert, name) {
  if (!Number.isInteger(wert) || wert < 1 || wert > INT_MAX) {
    throw ungueltig(`${name} muss eine positive ganze Zahl sein.`);
  }
  return wert;
}

/** Prüft eine ID aus der Adresse (Text). */
export function pruefePfadId(text, name) {
  return pruefeId(/^\d+$/.test(text ?? '') ? Number(text) : NaN, name);
}
