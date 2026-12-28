export function listenpfad(wertpapier, von, bis, klasse, seite) {
  const parameter = new URLSearchParams({ wertpapier, von, bis, seite });
  if (klasse !== 'alle') parameter.set('klasse', klasse);
  return 'nachrichten?' + parameter;
}

export function originalLink(url) {
  if (!url) return null;
  try {
    const adresse = new URL(url);
    return ['http:', 'https:'].includes(adresse.protocol) ? adresse.href : null;
  } catch {
    return null;
  }
}

// Treffer sind Begriffe ohne Positionsangaben. Längere Begriffe zuerst markieren.
export function textteile(text, treffer, feld) {
  const passend = treffer.filter(t => t.feld === feld && t.begriff?.trim())
    .sort((a, b) => b.begriff.length - a.begriff.length);
  if (!passend.length) return [{ text }];
  const muster = passend.map(t => t.begriff.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const wort = new RegExp('(?<![\\p{L}\\p{N}])(' + muster + ')(?![\\p{L}\\p{N}])', 'giu');
  return text.split(wort).map((teil, i) => ({
    text: teil,
    treffer: i % 2 ? passend.find(t => t.begriff.toLowerCase() === teil.toLowerCase()) : null,
  }));
}
