import { app } from '@azure/functions';
import { importiereKurse } from '../lib/import_ablauf.js';

app.timer('import_kurse', {
  // Läuft werktags nach Börsenschluss; die Frequenz bleibt unter dem Alpha-Vantage-Kontingent.
  schedule: '0 0 23 * * 1-5',
  runOnStartup: false,
  handler: async (_timer, context) => {
    const ergebnis = await importiereKurse(context);
    context.log('Alpha-Vantage-Import abgeschlossen:', ergebnis);
  },
});
