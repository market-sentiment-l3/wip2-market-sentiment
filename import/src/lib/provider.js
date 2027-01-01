import { createHash } from 'node:crypto';

export async function holeJson(url, { signal, fetchFn = fetch } = {}) {
  let response;
  try {
    response = await fetchFn(url, { signal, headers: { Accept: 'application/json' } });
  } catch {
    // Die URL kann einen API-Schlüssel enthalten. Netzwerkfehler daher ohne URL/Cause melden.
    throw new Error('Datenquelle konnte nicht erreicht werden.');
  }
  if (!response.ok) throw new Error(`Datenquelle antwortet mit HTTP ${response.status}`);
  return response.json();
}

export function zeitpunkt(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Ungültiger Zeitstempel von Datenquelle.');
  return date;
}

export function hashText(text) {
  return createHash('sha256').update(String(text), 'utf8').digest('hex');
}
