// Liest, wer angemeldet ist (LF-01, Pflichtenheft Kap. 6.1).
//
// Die Static Web App prüft das Sitzungs-Cookie und hängt die Identität als Header x-ms-client-principal an
// (Base64-JSON mit userId, userDetails, userRoles). Von außen mitgeschickte Header dieses Namens ersetzt sie.
import { ApiFehler } from './fehler.js';

/** Liefert { principalId, anzeigename, anbieter } oder wirft 401, wenn niemand angemeldet ist. */
export function leseAnmeldung(request) {
  const header = request.headers.get('x-ms-client-principal');
  let principal;
  try {
    principal = JSON.parse(Buffer.from(header ?? '', 'base64').toString('utf8'));
  } catch {
    // Fehlender oder unlesbarer Header: nicht angemeldet
  }
  if (!principal?.userId || !principal.userRoles?.includes('authenticated')) {
    throw new ApiFehler(401, 'NICHT_ANGEMELDET', 'Bitte melde dich an.');
  }
  return {
    principalId: principal.userId,
    // Spalte anzeigename: höchstens 100 Zeichen, nicht leer
    anzeigename: (principal.userDetails || 'Unbekannt').slice(0, 100),
    anbieter: principal.identityProvider || 'aad',
  };
}
