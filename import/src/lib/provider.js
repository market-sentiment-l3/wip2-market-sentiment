// Gemeinsame HTTP-Hilfe für externe Datenquellen. API-Schlüssel werden nie protokolliert.
export async function holeJson(url, { signal, fetchFn = fetch } = {}) {
  const response = await fetchFn(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Datenquelle antwortet mit HTTP ${response.status}`);
  }
  return response.json();
}

export function zeitpunkt(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Ungültiger Zeitstempel von Datenquelle.');
  return date;
}

export function hashText(text) {
  // Stabiler, reproduzierbarer Hash für Import-Deduplizierung (kein Sicherheitszweck).
  let hash = 2166136261;
  for (const char of String(text)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').repeat(8);
}
