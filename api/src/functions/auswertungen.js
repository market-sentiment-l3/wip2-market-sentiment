import { app } from '@azure/functions';
import { mitFehlerbehandlung } from '../lib/fehler.js';
import {
  auswertungenListe, auswertungenVergleich, auswertungLesen, auswertungLoeschen, auswertungSpeichern,
} from '../routen/auswertungen.js';

app.http('auswertungen-liste', {
  route: 'auswertungen',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(auswertungenListe),
});

app.http('auswertungen-speichern', {
  route: 'auswertungen',
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(auswertungSpeichern),
});

app.http('auswertungen-vergleich', {
  route: 'auswertungen/vergleich',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(auswertungenVergleich),
});

// {id:int}: Nur Zahlen, damit "vergleich" nie als ID gilt
app.http('auswertungen-lesen', {
  route: 'auswertungen/{id:int}',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(auswertungLesen),
});

app.http('auswertungen-loeschen', {
  route: 'auswertungen/{id:int}',
  methods: ['DELETE'],
  authLevel: 'anonymous',
  handler: mitFehlerbehandlung(auswertungLoeschen),
});
