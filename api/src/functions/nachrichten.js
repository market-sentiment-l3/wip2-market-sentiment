import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import { nachrichtDetail, nachrichtenListe } from '../routen/nachrichten.js';

app.http('nachrichten-liste', {
  route: 'nachrichten',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(nachrichtenListe),
});

app.http('nachrichten-detail', {
  route: 'nachrichten/{id}',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(nachrichtDetail),
});
