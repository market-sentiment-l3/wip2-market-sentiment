/** Rundet auf die angegebenen Nachkommastellen. null bleibt null. */
export function runde(wert, stellen) {
  if (wert === null) return null;
  return Number(wert.toFixed(stellen)) + 0; // + 0 macht aus -0 eine 0
}
