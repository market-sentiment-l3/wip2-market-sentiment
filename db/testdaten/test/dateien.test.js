import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BIS, erzeuge, istHandelstag, VON } from '../erzeugen.js';
import { bereiteKurseVor, bereiteNachrichtenVor, inhaltHash, leseCsv } from '../testdaten.js';

const IDS = new Map([['NVDA', 1], ['MSFT', 2], ['SAP', 3], ['SPY', 4], ['TSLA', 5]]);
const SPAETER = new Date('2027-03-01T00:00:00Z');
const zeile = { ticker: 'NVDA', headline: '[TEST] Titel', summary: 'Text', source: 'Demo', datetime: '2026-12-01T10:00:00Z', url: 'https://example.org/1', sprache: 'en' };

test('CSV-Dateien entsprechen dem Skript erzeugen.js', () => {
  for (const [datei, inhalt] of Object.entries(erzeuge())) {
    assert.equal(readFileSync(new URL(`../${datei}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n'), inhalt, datei);
  }
});

test('jede Nachricht ist als Test erkennbar, eindeutig und im Zeitraum', () => {
  const zeilen = leseCsv('nachrichten.csv');
  for (const z of zeilen) {
    assert.match(z.headline, /^\[TEST\] /);
    assert.ok(!z.url || z.url.startsWith('https://example.org/testdaten/'), z.url);
    assert.ok(z.datetime.slice(0, 10) >= VON && z.datetime.slice(0, 10) <= BIS, z.datetime);
  }
  const n = bereiteNachrichtenVor(zeilen, IDS, SPAETER);
  assert.equal(new Set(n.map((x) => `${x.wertpapier_id}|${x.inhalt_hash}`)).size, zeilen.length);
  const urls = n.filter((x) => x.url).map((x) => `${x.wertpapier_id}|${x.url}`);
  assert.equal(new Set(urls).size, urls.length);
  assert.equal(n.filter((x) => x.qualitaet === 'unvollstaendig').length, 3);
});

test('Kurse gibt es nur an Handelstagen, SAP steigt im Dezember genau um 10 %', () => {
  const zeilen = leseCsv('kurse.csv');
  assert.ok(zeilen.every((z) => istHandelstag(z.handelstag)));
  const sap = (tag) => Number(zeilen.find((z) => z.ticker === 'SAP' && z.handelstag === tag).schlusskurs);
  assert.equal(sap('2026-12-01'), 100);
  assert.equal(sap('2026-12-30'), 110);
});

test('Zukünftige Nachrichten und der heutige Kurs werden nicht geladen', () => {
  const jetzt = new Date('2026-12-01T12:00:00Z');
  const n = bereiteNachrichtenVor([zeile, { ...zeile, datetime: '2026-12-01T12:01:00Z' }], IDS, jetzt);
  assert.equal(n.length, 1);
  const k = bereiteKurseVor([
    { ticker: 'NVDA', handelstag: '2026-11-27', schlusskurs: '100.00' },
    { ticker: 'NVDA', handelstag: '2026-11-30', schlusskurs: '102.50' },
    { ticker: 'NVDA', handelstag: '2026-12-01', schlusskurs: '103.00' },
  ], IDS, jetzt);
  assert.deepEqual(k.map((x) => x.veraenderung_prozent), [null, 2.5]);
});

test('Fehlende Angaben: unvollständig speichern oder abbrechen', () => {
  const [n] = bereiteNachrichtenVor([{ ...zeile, source: '' }], IDS, SPAETER);
  assert.equal(n.quelle, 'unbekannt');
  assert.equal(n.qualitaet, 'unvollstaendig');
  assert.throws(() => bereiteNachrichtenVor([{ ...zeile, headline: '' }], IDS, SPAETER), /Überschrift/);
  assert.throws(() => bereiteNachrichtenVor([{ ...zeile, datetime: '' }], IDS, SPAETER), /Zeitpunkt/);
  assert.throws(() => bereiteNachrichtenVor([{ ...zeile, ticker: 'XXX' }], IDS, SPAETER), /XXX/);
  assert.throws(() => bereiteKurseVor([{ ticker: 'NVDA', handelstag: '2026-12-01', schlusskurs: '0' }], IDS, SPAETER), /ungültig/);
});

test('Hash ignoriert Großschreibung und Satzzeichen, aber nicht Datum und Wertpapier', () => {
  const h = inhaltHash('S&P 500 hits record!', '2026-12-03T21:15:00Z', 4);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(h, inhaltHash('s&p 500  HITS record', '2026-12-03T08:00:00Z', 4));
  assert.notEqual(h, inhaltHash('S&P 500 hits record!', '2026-12-04T21:15:00Z', 4));
  assert.notEqual(h, inhaltHash('S&P 500 hits record!', '2026-12-03T21:15:00Z', 1));
});
