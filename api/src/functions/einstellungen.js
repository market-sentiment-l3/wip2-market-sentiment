import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import { einstellungenLesen, einstellungenSpeichern } from '../routen/einstellungen.js';

app.http('einstellungen-lesen', {
  route: 'einstellungen',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(einstellungenLesen),
});

app.http('einstellungen-speichern', {
  route: 'einstellungen',
  methods: ['PUT'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(einstellungenSpeichern),
});
