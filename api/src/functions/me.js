import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import { me } from '../routen/me.js';

app.http('me', {
  route: 'me',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(me),
});
