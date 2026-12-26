import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import { listeEntfernen, listeHinzufuegen, listeLesen } from '../routen/beobachtungsliste.js';

app.http('beobachtungsliste-lesen', {
  route: 'beobachtungsliste',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(listeLesen),
});

app.http('beobachtungsliste-hinzufuegen', {
  route: 'beobachtungsliste',
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(listeHinzufuegen),
});

app.http('beobachtungsliste-entfernen', {
  route: 'beobachtungsliste/{wertpapier_id}',
  methods: ['DELETE'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(listeEntfernen),
});
