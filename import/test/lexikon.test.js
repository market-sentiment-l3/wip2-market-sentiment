import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, bereiteLexikonAuf, zuCsv, zuSql, LM, PROJEKT } from '../src/lib/lexikon.js';

const csv = 'Word,Positive,Negative\nGAIN,2020,0\nLOSS,0,2009\nOLD,-2021,0\nNEUTRAL,0,0\n';
const extra = [{begriff:'Record Revenue',polaritaet:1}];
test('Kategorien, Kleinbuchstaben, Sprache, Herkunft und Version', () => {
  const entries = bereiteLexikonAuf(csv, extra);
  assert.deepEqual(entries, [
    {begriff:'gain',sprache:'en',polaritaet:1,herkunft:LM},
    {begriff:'loss',sprache:'en',polaritaet:-1,herkunft:LM},
    {begriff:'record revenue',sprache:'en',polaritaet:1,herkunft:PROJEKT}
  ]);
  assert.match(zuCsv(entries), /^begriff,sprache,polaritaet,herkunft\n/);
  assert.match(zuCsv(entries), /"record revenue","en",1,"Projektgruppe L3 \(v1\.0\)"/);
});
test('Entfernte Kategorien werden ignoriert', () => {
  assert.deepEqual(bereiteLexikonAuf('Word,Positive,Negative\nOLD,-2023,-2024\n', []), []);
});
test('CSV unterstützt BOM, CRLF und Anführungszeichen', () => {
  assert.deepEqual(parseCsv('\uFEFFWord,Text\r\n"GAIN","a,b"\r\n'), [['Word','Text'],['GAIN','a,b']]);
});
test('Doppelte und widersprüchliche Begriffe werden abgelehnt', () => {
  assert.throws(()=>bereiteLexikonAuf('Word,Positive,Negative\nX,2020,2021\n', []), /Widersprüchliche/);
  assert.throws(()=>bereiteLexikonAuf(csv, [{begriff:'gain',polaritaet:1}]), /Doppelter/);
});
test('Ungültige Spalten und zu lange Begriffe werden abgelehnt', () => {
  assert.throws(()=>bereiteLexikonAuf('Word,Other\nX,1\n', []), /benötigt/);
  assert.throws(()=>bereiteLexikonAuf(csv, [{begriff:'x'.repeat(61),polaritaet:1}]), /zu lang/);
});
test('SQL verwendet vier Schemaspalten, Transaktion und Konfliktprüfung', () => {
  const sql = zuSql(bereiteLexikonAuf(csv, extra));
  assert.match(sql, /INSERT INTO dbo\.lexikon_eintrag \(begriff, sprache, polaritaet, herkunft\)/);
  assert.match(sql, /BEGIN TRANSACTION/);
  assert.match(sql, /THROW 50001/);
  assert.match(sql, /WHERE NOT EXISTS/);
  assert.doesNotMatch(sql, /DELETE FROM dbo\.lexikon_eintrag|UPDATE dbo\.lexikon_eintrag/);
});
test('SQL gruppiert maximal 500 Zeilen pro VALUES-Anweisung', () => {
  const rows = Array.from({length:501},(_,i)=>({begriff:'wort'+i,sprache:'en',polaritaet:1,herkunft:LM}));
  assert.equal((zuSql(rows).match(/INSERT INTO #ms40_lexikon/g)||[]).length,2);
});
test('SQL escaped Anführungszeichen und lehnt falsche Einträge ab', () => {
  assert.match(zuSql([{begriff:"company's",sprache:'en',polaritaet:1,herkunft:LM}]), /company''s/);
  assert.throws(()=>zuSql([{begriff:'x',sprache:'en',polaritaet:0,herkunft:LM}]), /Ungültiger/);
  assert.throws(()=>zuSql([]), /Leeres/);
});
