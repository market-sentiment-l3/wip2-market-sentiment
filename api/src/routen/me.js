// GET /api/me: Eigenes Profil (LF-01, Pflichtenheft v0.4 Kap. 6.1).
//
// Das Frontend ruft den Endpunkt nach der Anmeldung auf. Beim ersten Mal wird der Benutzer mit der Rolle
// "nutzer" angelegt, danach nur der Zeitpunkt der letzten Anmeldung aktualisiert.
import { meldeBenutzerAn } from '../lib/benutzer.js';

export async function me(request) {
  const profil = await meldeBenutzerAn(request);
  return { status: 200, jsonBody: profil, headers: { 'Cache-Control': 'no-store' } };
}
