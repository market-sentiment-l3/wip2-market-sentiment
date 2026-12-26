import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import { methodik } from '../routen/methodik.js';

app.http('methodik', {
  route: 'methodik',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(methodik),
});
