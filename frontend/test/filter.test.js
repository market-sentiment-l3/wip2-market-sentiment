import test from 'node:test';
import assert from 'node:assert/strict';
import { leseFilter, zeitraumFehler } from '../src/lib/filter.js';

test('Einzeltag und 365 Tage gelten, 366 und umgekehrte Reihenfolge nicht', () => {
  assert.equal(zeitraumFehler('2026-03-29', '2026-03-29'), '');
  assert.equal(zeitraumFehler('2026-01-01', '2026-12-31'), '');
  assert.match(zeitraumFehler('2024-01-01', '2024-12-31'), /365/);
  assert.match(zeitraumFehler('2026-03-30', '2026-03-29'), /Startdatum/);
});

test('Lesezeichen, fehlende Parameter und ungültiges Kalenderdatum', () => {
  assert.deepEqual(leseFilter(''), { art: 'Alle', ticker: null, bereich: null });
  const f = leseFilter('?art=ETF&ticker=SPY&von=2026-02-28&bis=2026-02-28');
  assert.deepEqual(f, { art: 'ETF', ticker: 'SPY', bereich: { tage: null, von: '2026-02-28', bis: '2026-02-28' } });
  assert.equal(leseFilter('?von=2026-02-29').bereich.von, '');
});
