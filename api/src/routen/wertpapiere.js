// GET /api/wertpapiere?suche=&typ=: Verfügbare Wertpapiere suchen (LF-02, Pflichtenheft v0.4 Kap. 6.1).
import { holeBenutzerId } from '../lib/benutzer.js';
import { ohneBenutzer, sql } from '../lib/datenbank.js';
import { ungueltig } from '../lib/eingabe.js';

const TYPEN = ['Aktie', 'ETF', 'Index'];
const SUCHE_MAX = 100; // so lang wie die Spalte name

export async function wertpapiere(request) {
  // Leere Parameter (?suche=&typ=) bedeuten: kein Filter
  const suche = (request.query.get('suche') ?? '').trim();
  const typ = request.query.get('typ') || null;
  if (suche.length > SUCHE_MAX) throw ungueltig(`Der Suchtext darf höchstens ${SUCHE_MAX} Zeichen haben.`);
  if (typ && !TYPEN.includes(typ)) throw ungueltig(`Unbekannter Typ. Erlaubt sind ${TYPEN.join(', ')}.`);

  await holeBenutzerId(request); // prüft Anmeldung und Sperre

  // CHARINDEX statt LIKE: % und _ im Suchtext sind normale Zeichen. Groß- und Kleinschreibung ist egal (Sortierung _CI).
  const ergebnis = await ohneBenutzer((anfrage) => anfrage()
    .input('suche', sql.NVarChar(SUCHE_MAX), suche)
    .input('typ', sql.NVarChar(10), typ)
    .query(`
      SELECT wertpapier_id, ticker, name, typ, markt, waehrung
        FROM dbo.wertpapier
       WHERE ist_aktiv = 1
         AND (@suche = N'' OR CHARINDEX(@suche, ticker) > 0 OR CHARINDEX(@suche, name) > 0)
         AND (@typ IS NULL OR typ = @typ)
       ORDER BY ticker`));
  return { status: 200, jsonBody: ergebnis.recordset, headers: { 'Cache-Control': 'no-store' } };
}
