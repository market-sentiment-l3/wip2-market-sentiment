import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboard, marktdaten } from '../src/data/demoQuelle.js';
import { auswertungenLesen } from '../src/data/demoSpeicher.js';

test('Demo bleibt gekennzeichnet und speichert höchstens 50 Momentaufnahmen', async (t) => {
  const alt = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const daten = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true, value: { getItem: key => daten.get(key), setItem: (key, wert) => daten.set(key, wert) },
  });
  t.after(() => {
    if (alt) Object.defineProperty(globalThis, 'sessionStorage', alt);
    else delete globalThis.sessionStorage;
  });

  const quelle = dashboard();
  assert.equal(quelle.demo, true);
  assert.equal(marktdaten().demo, true);
  const anzahl = auswertungenLesen().length;
  await dashboard('SAP').speichern();
  const [sap] = auswertungenLesen();
  assert.equal(sap.ticker, 'SAP');
  assert.match(sap.name, /^SAP /);
  assert.equal(sap.score, 54);
  for (let i = anzahl + 1; i < 50; i++) await quelle.speichern();
  assert.match(await quelle.speichern(), /Maximal 50/);
  const liste = auswertungenLesen();
  assert.equal(liste.length, 50);
  assert.equal(new Set(liste.map(x => x.id)).size, 50);
  assert.equal(liste[0].score, quelle.kennzahlen.gesamtScore);
});
