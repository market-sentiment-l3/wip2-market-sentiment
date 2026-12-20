// GET /api/health: Zeigt, ob die API läuft.
//
// Ohne Parameter wird die Datenbank nicht angefragt. So weckt ein Health-Check die pausierte Datenbank
// nicht auf und verbraucht kein Freikontingent. Mit ?pruefen=datenbank wird zusätzlich SELECT 1 ausgeführt.
import { datenbankErreichbar } from '../lib/datenbank.js';
import { datenbankKonfiguriert } from '../lib/einstellungen.js';

export async function health(request) {
  const antwort = {
    status: 'ok',
    zeit: new Date().toISOString(),
    datenbank: datenbankKonfiguriert() ? 'konfiguriert' : 'nicht konfiguriert',
  };
  if (request.query.get('pruefen') === 'datenbank') {
    await datenbankErreichbar(); // wirft bei Problemen einen ApiFehler 503 im einheitlichen Format
    antwort.datenbank = 'erreichbar';
  }
  return { status: 200, jsonBody: antwort, headers: { 'Cache-Control': 'no-store' } };
}
