import test from 'node:test';
import assert from 'node:assert/strict';
import { auswahlPfade, prozent, speichern } from '../src/lib/dashboard.js';

const auswahl = { wertpapier: 'SAP', von: '2026-12-01', bis: '2026-12-07' };

test('Dashboard und Kurse verwenden dieselbe Auswahl, Rangliste nur den Zeitraum', () => {
  const p = auswahlPfade('SAP', auswahl);
  for (const name of ['sentiment', 'kurse', 'nachrichten']) {
    const url = new URL(p[name], 'https://example.org/');
    assert.equal(url.pathname, '/' + name);
    for (const [feld, wert] of Object.entries(auswahl)) assert.equal(url.searchParams.get(feld), wert);
  }
  assert.equal(p.rangliste, 'rangliste?von=2026-12-01&bis=2026-12-07');
  assert.equal(prozent(0.29), '29 %');
  assert.equal(prozent(0), '0 %');
  assert.equal(prozent(null), '–');
});

test('Keine Anfrage bei fehlender Auswahl oder ungültiger Zeitspanne', () => {
  assert.equal(auswahlPfade('', auswahl), null);
  for (const bis of ['', '2025-12-31', '2027-01-01']) {
    assert.equal(auswahlPfade('SAP', { von: '2026-01-01', bis }), null);
  }
  assert.ok(auswahlPfade('SAP', { von: '2026-01-01', bis: '2026-12-31' }));
});

test('POST sendet nur Name und Auswahl und übernimmt neu berechnete Werte', async t => {
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url, '/api/auswertungen');
    assert.equal(opts.method, 'POST');
    assert.deepEqual(JSON.parse(opts.body), { ...auswahl, name: 'Test' });
    return Response.json({ ticker: 'SAP', score: 0 }, { status: 201 });
  });
  assert.equal((await speichern({ ...auswahl, score: 54 }, ' Test ')).score, 0);
});
