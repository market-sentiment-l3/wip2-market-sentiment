import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import { wertpapiere } from '../routen/wertpapiere.js';

app.http('wertpapiere', {
  route: 'wertpapiere',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(wertpapiere),
});
