import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import { sentiment } from '../routen/sentiment.js';

app.http('sentiment', {
  route: 'sentiment',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(sentiment),
});
