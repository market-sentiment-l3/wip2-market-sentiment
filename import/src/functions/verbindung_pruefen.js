// Prüft, ob die Function App Datenbank und Key Vault erreicht. Zeigt nie Schlüssel an.
// Aufruf nur mit dem Hauptschlüssel der Function App (authLevel admin), siehe import/README.md.
import { app } from '@azure/functions';
import { holePool } from '../lib/datenbank.js';
import { schluessel } from '../lib/schluessel.js';

async function pruefen(context, name, arbeit) {
  try {
    return await arbeit();
  } catch (err) {
    context.error(`Verbindungsprüfung ${name}:`, err);
    return 'Fehler, Details stehen in Application Insights';
  }
}

app.http('verbindung_pruefen', {
  methods: ['GET'],
  authLevel: 'admin',
  handler: async (request, context) => {
    const datenbank = await pruefen(context, 'Datenbank', async () => {
      const pool = await holePool();
      const r = await pool.request().query('SELECT COUNT(*) AS anzahl FROM dbo.wertpapier WHERE ist_aktiv = 1');
      return `ok, ${r.recordset[0].anzahl} aktive Wertpapiere`;
    });
    const vorhanden = (name) => {
      try {
        schluessel(name);
        return 'vorhanden';
      } catch {
        return 'fehlt noch';
      }
    };
    return {
      jsonBody: {
        datenbank,
        finnhub: vorhanden('FINNHUB_API_KEY'),
        alphaVantage: vorhanden('ALPHAVANTAGE_API_KEY'),
      },
      headers: { 'Cache-Control': 'no-store' },
    };
  },
});
