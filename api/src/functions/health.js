import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import { health } from '../routen/health.js';

app.http('health', {
  route: 'health',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(health),
});
