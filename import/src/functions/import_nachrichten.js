import { app } from '@azure/functions';
import { importiereNachrichten } from '../lib/import_ablauf.js';

app.timer('import_nachrichten', {
  // MS-39 legt den Zeitplan fest. Der manuelle Aufruf dient nur zur kontrollierten Ausführung.
  schedule: '0 0 2 * * 1-5',
  runOnStartup: false,
  handler: async (_timer, context) => {
    const ergebnis = await importiereNachrichten(context);
    context.log('Finnhub-Import abgeschlossen:', ergebnis);
  },
});
