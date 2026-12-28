// Prüft /api/sentiment, /api/nachrichten und /api/auswertungen (MS-35).
// Die Tests mit Datenbank laufen nur mit SQL_TEST=1 (siehe api/README.md) und nie gegen Azure.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import functions from '@azure/functions';
import { leseAuswahl } from '../src/lib/eingabe.js';
import { mitFehlerbehandlung } from '../src/lib/fehler.js';
import { datenstand, gesamtScore, kursScore } from '../src/lib/sentiment.js';
import { sentiment } from '../src/routen/sentiment.js';
import { nachrichtDetail, nachrichtenListe, rechenweg } from '../src/routen/nachrichten.js';
import {
  auswertungenListe, auswertungenVergleich, auswertungLesen, auswertungLoeschen, auswertungSpeichern,
} from '../src/routen/auswertungen.js';

const { HttpRequest } = functions;
const kontext = { functionName: 'ms35', error: (...a) => console.error(...a), warn() {} };

const ENDPUNKTE = {
  'GET sentiment': sentiment,
  'GET nachrichten': nachrichtenListe,
  'GET nachrichten/1': nachrichtDetail,
  'GET auswertungen': auswertungenListe,
  'POST auswertungen': auswertungSpeichern,
  'GET auswertungen/1': auswertungLesen,
  'DELETE auswertungen/1': auswertungLoeschen,
  'GET auswertungen/vergleich': auswertungenVergleich,
};

/** Ruft einen Endpunkt als Person auf, z. B. rufe('ms35test-a', 'GET', 'auswertungen/3'). */
function rufe(person, method, pfad, inhalt) {
  const weg = pfad.split('?')[0];
  const [, id] = weg.split('/');
  const principal = { identityProvider: 'aad', userId: person, userDetails: person, userRoles: ['anonymous', 'authenticated'] };
  const request = new HttpRequest({
    url: `http://localhost:7071/api/${pfad}`,
    method,
    headers: person ? { 'x-ms-client-principal': Buffer.from(JSON.stringify(principal)).toString('base64') } : {},
    params: id === undefined ? {} : { id },
    body: inhalt === undefined ? undefined : { string: JSON.stringify(inhalt) },
  });
  const endpunkt = ENDPUNKTE[`${method} ${weg}`] ?? ENDPUNKTE[`${method} ${weg.replace(/\/.*/, '/1')}`];
  return mitFehlerbehandlung(endpunkt)(request, kontext);
}

function istFehler(antwort, status, code, hinweis) {
  assert.deepEqual([antwort.status, antwort.jsonBody?.code], [status, code], hinweis);
  assert.equal(typeof antwort.jsonBody.fehler, 'string');
}

test('ohne Anmeldung antworten alle Endpunkte mit 401', async () => {
  for (const name of Object.keys(ENDPUNKTE)) {
    istFehler(await rufe(null, ...name.split(' ')), 401, 'NICHT_ANGEMELDET', name);
  }
});

test('Zeitraum: gültige Tage, richtige Reihenfolge, höchstens 365 Tage', () => {
  const lies = (von, bis) => leseAuswahl({ query: new URLSearchParams({ wertpapier: 'NVDA', von, bis }) });
  assert.deepEqual(lies('2026-12-02', '2026-12-02'), { ticker: 'NVDA', von: '2026-12-02', bis: '2026-12-02' });
  lies('2026-01-01', '2026-12-31'); // genau 365 Tage
  for (const [von, bis] of [['2026-12-03', '2026-12-02'], ['2026-01-01', '2027-01-01'], ['2026-02-30', '2026-03-01'],
    ['02.12.2026', '2026-12-02'], ['', '2026-12-02'], ['0000-01-01', '0000-01-02'], ['2026-13-01', '2026-13-02']]) {
    assert.throws(() => lies(von, bis), { status: 400, code: 'UNGUELTIGE_EINGABE' }, `${von} bis ${bis}`);
  }
});

test('Kurs-Score und Gesamt-Score nach Kap. 6.5 (T-23)', () => {
  assert.equal(Math.round(kursScore(100, 110) * 1000) / 1000, 100);
  assert.equal(kursScore(100, 150), 100);
  assert.equal(kursScore(100, 50), 0);
  assert.equal(kursScore(80, 80), 50);
  assert.equal(gesamtScore(60, 100), 68);
  assert.equal(gesamtScore(60, null), 60, 'ohne Kurse gilt der Nachrichten-Score');
  assert.equal(gesamtScore(null, 100), null, 'ohne Nachrichten kein Gesamt-Score');
});

test('Datenstand: veraltet nach mehr als 16 Stunden (T-16)', () => {
  const jetzt = Date.parse('2026-12-02T22:00:00Z');
  assert.equal(datenstand(3, new Date('2026-12-02T06:00:00Z'), jetzt), 'aktuell');
  assert.equal(datenstand(3, new Date('2026-12-02T05:59:59Z'), jetzt), 'veraltet');
  assert.equal(datenstand(3, null, jetzt), 'veraltet');
  assert.equal(datenstand(0, new Date(jetzt), jetzt), 'keine_daten');
});

test('Rechenweg berücksichtigt Gewicht und Verneinung (T-19)', () => {
  const t = (polaritaet, gewicht, verneint = false) => ({ polaritaet, gewicht, verneint });
  assert.deepEqual(rechenweg([t(1, 2)]), { positiv: 2, negativ: 0, formel: '(2 - 0) / (2 + 0 + 2) = 0.5' });
  assert.deepEqual(rechenweg([t(-1, 2, true), t(-1, 1), t(1, 1, true)]),
    { positiv: 2, negativ: 2, formel: '(2 - 2) / (2 + 2 + 2) = 0' });
  assert.deepEqual(rechenweg([]), { positiv: 0, negativ: 0, formel: '(0 - 0) / (0 + 0 + 2) = 0' });
});

test('MS-35 mit Datenbank', { skip: process.env.SQL_TEST !== '1' && 'SQL_TEST=1 nicht gesetzt' }, async (t) => {
  const { mitBenutzer, ohneBenutzer, schliessePool } = await import('../src/lib/datenbank.js');
  const abfrage = async (text) => (await ohneBenutzer((a) => a().query(text))).recordset;
  const A = 'ms35test-a';
  const B = 'ms35test-b';
  const benutzer = () => abfrage("SELECT benutzer_id FROM dbo.benutzer WHERE principal_id LIKE N'ms35test-%'");

  const aufraeumen = async () => {
    for (const { benutzer_id: id } of await benutzer()) {
      await mitBenutzer(id, (a) => a().query('DELETE FROM dbo.auswertung;'));
    }
    await abfrage(`
      DECLARE @w TABLE (id INT);
      INSERT INTO @w SELECT wertpapier_id FROM dbo.wertpapier WHERE ticker LIKE N'ZY%';
      DELETE FROM dbo.nachricht WHERE wertpapier_id IN (SELECT id FROM @w);
      DELETE FROM dbo.kurs WHERE wertpapier_id IN (SELECT id FROM @w);
      DELETE FROM dbo.score_tag WHERE wertpapier_id IN (SELECT id FROM @w);
      DELETE FROM dbo.wertpapier WHERE wertpapier_id IN (SELECT id FROM @w);
      DELETE FROM dbo.import_lauf WHERE gelesen = -35;
      DELETE FROM dbo.benutzer WHERE principal_id LIKE N'ms35test-%';`);
  };
  after(async () => {
    await aufraeumen();
    await schliessePool();
  });
  await aufraeumen();

  // ZYA: 1.–10.11.2026 mit Nachrichten, Kursen und Tageswerten. ZYB: 60 gleichzeitige Nachrichten zum Blättern.
  const wertpapiere = await abfrage(`
    INSERT INTO dbo.wertpapier (ticker, name, typ, markt, waehrung)
    OUTPUT inserted.ticker, inserted.wertpapier_id
    VALUES (N'ZYA', N'Test A', N'Aktie', N'Test', 'USD'), (N'ZYB', N'Test B', N'Aktie', N'Test', 'USD')`);
  const ids = Object.fromEntries(wertpapiere.map((w) => [w.ticker, w.wertpapier_id]));

  let nummer = 0;
  /** Legt eine Nachricht an. Ohne score bleibt sie unbewertet. Liefert die ID. */
  const nachricht = async (zeit, score, mehr = {}) => {
    nummer += 1;
    const n = { ticker: 'ZYA', quelle: 'Reuters', zusammenfassung: 'Text', url: `https://example.org/${nummer}`, test: 0, treffer: null, ...mehr };
    const klasse = score > 0.05 ? 'positiv' : score < -0.05 ? 'negativ' : 'neutral';
    const vollstaendig = n.quelle !== 'unbekannt' && n.zusammenfassung && n.url;
    return ohneBenutzer(async (anfrage) => {
      const { recordset: [{ id }] } = await anfrage()
        .input('titel', `Meldung ${nummer}`).input('quelle', n.quelle).input('text', n.zusammenfassung).input('url', n.url)
        .input('zeit', zeit).input('hash', String(nummer).padStart(64, '0')).input('test', n.test)
        .input('qualitaet', vollstaendig ? 'ok' : 'unvollstaendig').input('wertpapier', ids[n.ticker])
        .query(`INSERT INTO dbo.nachricht (wertpapier_id, ueberschrift, zusammenfassung, quelle, quelle_typ, url,
                                           veroeffentlicht_am, inhalt_hash, ist_testdaten, qualitaet)
                OUTPUT inserted.nachricht_id AS id
                VALUES (@wertpapier, @titel, @text, @quelle, N'API', @url, @zeit, @hash, @test, @qualitaet)`);
      if (score !== undefined) {
        await anfrage().input('id', id).input('score', score).input('klasse', klasse)
          .input('treffer', n.treffer && JSON.stringify(n.treffer))
          .query(`INSERT INTO dbo.bewertung (nachricht_id, verfahren, score, klasse, treffer, verfahren_version)
                  VALUES (@id, N'lexikon', @score, @klasse, @treffer, N'1.1')`);
      }
      return Number(id);
    });
  };

  const treffer = [{ begriff: 'record revenue', polaritaet: 1, verneint: false, feld: 'titel', gewicht: 2 }];
  const positiv = await nachricht('2026-11-10T23:59:59', 0.5, { treffer });
  const negativ = await nachricht('2026-11-03T00:00:00', -0.4, { quelle: 'unbekannt', zusammenfassung: null, url: null });
  const unbewertet = await nachricht('2026-11-05T12:00:00');
  await nachricht('2026-10-31T23:59:59', 1); // knapp vor dem Zeitraum
  await nachricht('2026-11-11T00:00:00', 1); // knapp danach
  await abfrage(`
    INSERT INTO dbo.kurs (wertpapier_id, handelstag, schlusskurs, quelle, ist_testdaten) VALUES
      (${ids.ZYA}, '2026-10-30', 50, N'Test', 1), (${ids.ZYA}, '2026-11-02', 100, N'Test', 0),
      (${ids.ZYA}, '2026-11-05', 90, N'Test', 0), (${ids.ZYA}, '2026-11-09', 104, N'Test', 0);
    INSERT INTO dbo.score_tag (wertpapier_id, tag, nachrichten_score, kurs_score, gesamt_score) VALUES
      (${ids.ZYA}, '2026-10-31', 10, 10, 10), (${ids.ZYA}, '2026-11-02', NULL, 50, NULL),
      (${ids.ZYA}, '2026-11-03', 30, 50, 34.04), (${ids.ZYA}, '2026-11-04', NULL, NULL, NULL),
      (${ids.ZYA}, '2026-11-10', 60.54, 70, 62.44);`);

  const ZEITRAUM = 'von=2026-11-01&bis=2026-11-10';
  const lies = async (pfad, person = A) => {
    const antwort = await rufe(person, 'GET', pfad);
    assert.equal(antwort.status, 200, JSON.stringify(antwort.jsonBody));
    return JSON.parse(JSON.stringify(antwort.jsonBody)); // so kommt es im Browser an
  };
  const speichere = (person, mehr = {}) => rufe(person, 'POST', 'auswertungen',
    { name: 'Test', wertpapier: 'ZYA', von: '2026-11-01', bis: '2026-11-10', ...mehr });

  await t.test('Sentiment: Werte von Hand nachgerechnet (T-21, T-22, T-24)', async () => {
    const s = await lies(`sentiment?wertpapier=ZYA&${ZEITRAUM}`);
    // Gewichte: 0 Tage = 1, 7 Tage = 0,5. Mittel = (0,5 − 0,2) / 1,5 = 0,2, also 60. Kurs +4 % = 70.
    assert.deepEqual(s.score, { gesamt: 62, nachrichten: 60, kurse: 70 });
    assert.equal(s.anzahl, 2, 'Randtage zählen mit, unbewertete Nachrichten nicht');
    assert.deepEqual(s.anzahl_je_klasse, { positiv: 1, neutral: 0, negativ: 1 });
    assert.deepEqual(s.verteilung, { positiv: 0.5, neutral: 0, negativ: 0.5 });
    assert.deepEqual(s.verlauf, [
      { tag: '2026-11-02', gesamt: null, nachrichten: null, kurse: 50 },
      { tag: '2026-11-03', gesamt: 34, nachrichten: 30, kurse: 50 },
      { tag: '2026-11-10', gesamt: 62.4, nachrichten: 60.5, kurse: 70 },
    ]);
    assert.equal(s.trend, 28.4);
    assert.deepEqual([s.wenig_daten, s.enthaelt_testdaten], [true, false]);
    assert.equal(s.aktualitaet.letzte_nachricht, '2026-11-10T23:59:59.000Z');
    assert.deepEqual([s.verfahren, s.verfahren_version], ['lexikon', '1.1']);
    assert.deepEqual(s.gewichtung, { nachrichten: 0.8, kurse: 0.2, halbwertszeit_tage: 7 });
    assert.equal((await lies(`sentiment?wertpapier=zya&${ZEITRAUM}`)).wertpapier, 'ZYA');
    assert.equal((await lies('sentiment?wertpapier=ZYA&von=2026-10-30&bis=2026-11-10')).enthaelt_testdaten, true, 'Testkurs');
  });

  await t.test('Sentiment ohne Kurse und ganz ohne Daten', async () => {
    const ohneKurse = await lies('sentiment?wertpapier=ZYA&von=2026-11-10&bis=2026-11-10');
    assert.deepEqual(ohneKurse.score, { gesamt: 75, nachrichten: 75, kurse: null });
    assert.equal(ohneKurse.trend, null, 'ein Tageswert ergibt keinen Trend');
    const leer = await lies('sentiment?wertpapier=ZYA&von=2026-01-01&bis=2026-01-07');
    assert.deepEqual(leer.score, { gesamt: null, nachrichten: null, kurse: null });
    assert.deepEqual(leer.verteilung, { positiv: null, neutral: null, negativ: null });
    assert.deepEqual([leer.anzahl, leer.trend, leer.verlauf, leer.wenig_daten, leer.enthaelt_testdaten], [0, null, [], true, false]);
    assert.deepEqual([leer.aktualitaet.letzte_nachricht, leer.aktualitaet.status], [null, 'keine_daten']);
  });

  await t.test('Datenstand richtet sich nach Finnhub, nicht nach RSS (T-10)', async () => {
    const lauf = (quelle, status) => abfrage(`
      INSERT INTO dbo.import_lauf (typ, quelle, start, ende, status, gelesen)
      VALUES (N'nachrichten', N'${quelle}', SYSUTCDATETIME(), SYSUTCDATETIME(), N'${status}', -35)`);
    const status = async () => (await lies(`sentiment?wertpapier=ZYA&${ZEITRAUM}`)).aktualitaet.status;
    await lauf('RSS', 'erfolgreich');
    await lauf('Finnhub', 'fehlerhaft');
    assert.equal(await status(), 'veraltet');
    await lauf('Finnhub', 'erfolgreich');
    assert.equal(await status(), 'aktuell');
  });

  await t.test('Nachrichten: Felder, Reihenfolge, Filter', async () => {
    const liste = await lies(`nachrichten?wertpapier=ZYA&${ZEITRAUM}`);
    const { nachrichten, ...kopf } = liste;
    assert.deepEqual(kopf, { wertpapier: 'ZYA', von: '2026-11-01', bis: '2026-11-10', klasse: null, seite: 1, seiten: 1,
      seitengroesse: 25, gesamt: 2, enthaelt_testdaten: false });
    assert.deepEqual(nachrichten[0], { id: positiv, ticker: 'ZYA', titel: 'Meldung 1', quelle: 'Reuters', quelle_typ: 'API',
      url: 'https://example.org/1', zeit: '2026-11-10T23:59:59.000Z', wert: 0.5, klasse: 'positiv', qualitaet: 'ok',
      fehlende_felder: [], ist_testdaten: false });
    assert.deepEqual([nachrichten[1].id, nachrichten[1].quelle, nachrichten[1].fehlende_felder],
      [negativ, null, ['zusammenfassung', 'url', 'quelle']]);
    const nurNegativ = await lies(`nachrichten?wertpapier=ZYA&${ZEITRAUM}&klasse=negativ`);
    assert.deepEqual([nurNegativ.klasse, nurNegativ.gesamt, nurNegativ.nachrichten.map((n) => n.id)], ['negativ', 1, [negativ]]);
    assert.deepEqual((await lies(`nachrichten?wertpapier=ZYA&${ZEITRAUM}&klasse=neutral`)).nachrichten, []);
  });

  await t.test('Nachrichten: Blättern mit 25 je Seite', async () => {
    for (let i = 0; i < 60; i++) await nachricht('2026-11-05T08:00:00', 0, { ticker: 'ZYB', test: i === 0 ? 1 : 0 });
    const seiten = [];
    for (const seite of [1, 2, 3, 4]) seiten.push(await lies(`nachrichten?wertpapier=ZYB&${ZEITRAUM}&seite=${seite}`));
    assert.deepEqual(seiten.map((s) => s.nachrichten.length), [25, 25, 10, 0]);
    assert.ok(seiten.every((s) => s.gesamt === 60 && s.seiten === 3 && s.enthaelt_testdaten), 'gilt für alle Treffer');
    assert.equal(new Set(seiten.flatMap((s) => s.nachrichten.map((n) => n.id))).size, 60, 'nichts doppelt, nichts fehlt');
    assert.deepEqual((await lies(`nachrichten?wertpapier=ZYB&${ZEITRAUM}&seite=2147483647`)).nachrichten, []);
  });

  await t.test('Nachricht im Detail mit Treffern und Rechenweg (T-19)', async () => {
    const n = await lies(`nachrichten/${positiv}`);
    assert.deepEqual(n.treffer, treffer);
    assert.deepEqual(n.rechnung, { positiv: 2, negativ: 0, formel: '(2 - 0) / (2 + 0 + 2) = 0.5' });
    assert.deepEqual([n.titel, n.zusammenfassung, n.wert, n.verfahren, n.verfahren_version], ['Meldung 1', 'Text', 0.5, 'lexikon', '1.1']);
    assert.ok(!Number.isNaN(Date.parse(n.bewertet_am)));
    assert.deepEqual((await lies(`nachrichten/${negativ}`)).treffer, []);
    istFehler(await rufe(A, 'GET', `nachrichten/${unbewertet}`), 404, 'NICHT_GEFUNDEN', 'nicht bewertet');
    istFehler(await rufe(A, 'GET', 'nachrichten/9007199254740991'), 404, 'NICHT_GEFUNDEN', 'BIGINT');
    istFehler(await rufe(A, 'GET', 'nachrichten/abc'), 400, 'UNGUELTIGE_EINGABE');
  });

  await t.test('ungültige Parameter', async () => {
    for (const pfad of ['sentiment', 'nachrichten']) {
      istFehler(await rufe(A, 'GET', `${pfad}?${ZEITRAUM}`), 400, 'UNGUELTIGE_EINGABE', 'ohne Wertpapier');
      istFehler(await rufe(A, 'GET', `${pfad}?wertpapier=ZYA&von=2026-11-01`), 400, 'UNGUELTIGE_EINGABE', 'ohne bis');
      istFehler(await rufe(A, 'GET', `${pfad}?wertpapier=GIBTSNICHT&${ZEITRAUM}`), 404, 'NICHT_GEFUNDEN');
    }
    for (const rest of ['klasse=super', 'seite=0', 'seite=-1', 'seite=1.5', 'seite=99999999999']) {
      istFehler(await rufe(A, 'GET', `nachrichten?wertpapier=ZYA&${ZEITRAUM}&${rest}`), 400, 'UNGUELTIGE_EINGABE', rest);
    }
  });

  await t.test('Auswertung speichern: Werte wie im Dashboard und danach eingefroren (T-26)', async () => {
    const s = await lies(`sentiment?wertpapier=ZYA&${ZEITRAUM}`);
    const antwort = await speichere(A, { name: '  ZYA November ' });
    assert.equal(antwort.status, 201);
    const { id, gespeichert_am: am, ...werte } = JSON.parse(JSON.stringify(antwort.jsonBody));
    assert.ok(Math.abs(Date.now() - Date.parse(am)) < 60_000, 'Zeitpunkt in UTC');
    assert.deepEqual(werte, { name: 'ZYA November', ticker: 'ZYA', von: '2026-11-01', bis: '2026-11-10', score: s.score.gesamt,
      nachrichten_score: s.score.nachrichten, kurs_score: s.score.kurse, meldungen: 2, ...s.verteilung, trend: s.trend,
      gewichtung: s.gewichtung, verfahren_version: '1.1' });

    await nachricht('2026-11-10T10:00:00', -1); // neue Nachricht ändert das Dashboard, aber nicht die Auswertung
    assert.notEqual((await lies(`sentiment?wertpapier=ZYA&${ZEITRAUM}`)).score.gesamt, s.score.gesamt);
    assert.deepEqual(await lies(`auswertungen/${id}`), { id, gespeichert_am: am, ...werte });
    assert.deepEqual(await lies('auswertungen'), [{ id, gespeichert_am: am, ...werte }]);
  });

  await t.test('Auswertungen vergleichen (T-27)', async () => {
    const [{ id: alt }] = await lies('auswertungen');
    const { id: neu } = (await speichere(A)).jsonBody;
    const { id: leer } = (await speichere(A, { von: '2026-01-01', bis: '2026-01-07' })).jsonBody;
    assert.deepEqual((await lies('auswertungen')).map((x) => x.id), [leer, neu, alt], 'neueste zuerst');

    const v = await lies(`auswertungen/vergleich?ids=${alt},${neu}`);
    assert.deepEqual([v.a, v.b], [await lies(`auswertungen/${alt}`), await lies(`auswertungen/${neu}`)]);
    // b: Mittel = (0,5 − 0,2 − 1) / 2,5 = −0,28, also 36. Gesamt = 0,8 · 36 + 0,2 · 70 = 42,8.
    assert.deepEqual(v.differenzen, { score: -19.2, nachrichten_score: -24, kurs_score: 0, meldungen: 1, positiv: -0.17,
      neutral: 0, negativ: 0.17, trend: 0 });
    const mitLeer = (await lies(`auswertungen/vergleich?ids=${alt},${leer}`)).differenzen;
    assert.deepEqual([mitLeer.score, mitLeer.positiv, mitLeer.meldungen], [null, null, -2]);

    for (const wert of ['', `${alt}`, `${alt},${alt}`, `${alt},${neu},${leer}`, `${alt},abc`, `${alt},`, '0,1']) {
      istFehler(await rufe(A, 'GET', `auswertungen/vergleich?ids=${wert}`), 400, 'UNGUELTIGE_EINGABE', wert);
    }
    istFehler(await rufe(A, 'GET', `auswertungen/vergleich?ids=${alt},2147483647`), 404, 'NICHT_GEFUNDEN');
  });

  await t.test('fremde Auswertungen sind nicht erreichbar (T-07)', async () => {
    const [{ id }, { id: zweite }] = await lies('auswertungen');
    assert.deepEqual(await lies('auswertungen', B), []);
    istFehler(await rufe(B, 'GET', `auswertungen/${id}`), 404, 'NICHT_GEFUNDEN');
    istFehler(await rufe(B, 'DELETE', `auswertungen/${id}`), 404, 'NICHT_GEFUNDEN');
    istFehler(await rufe(B, 'GET', `auswertungen/vergleich?ids=${id},${zweite}`), 404, 'NICHT_GEFUNDEN');
    assert.equal((await lies('auswertungen')).length, 3);
  });

  await t.test('Auswertung löschen', async () => {
    const [{ id }] = await lies('auswertungen');
    const antwort = await rufe(A, 'DELETE', `auswertungen/${id}`);
    assert.deepEqual([antwort.status, antwort.jsonBody], [204, undefined]);
    istFehler(await rufe(A, 'GET', `auswertungen/${id}`), 404, 'NICHT_GEFUNDEN');
    istFehler(await rufe(A, 'DELETE', `auswertungen/${id}`), 404, 'NICHT_GEFUNDEN');
  });

  await t.test('Speichern mit ungültigen Eingaben', async () => {
    for (const mehr of [{ name: undefined }, { name: '  ' }, { name: 5 }, { name: 'x'.repeat(101) }, { wertpapier: undefined },
      { wertpapier: 5 }, { von: undefined }, { von: '2026-11-11' }, { bis: 20261110 }, { bis: '2027-11-10' }]) {
      istFehler(await speichere(A, mehr), 400, 'UNGUELTIGE_EINGABE', JSON.stringify(mehr));
    }
    istFehler(await speichere(A, { wertpapier: 'GIBTSNICHT' }), 404, 'NICHT_GEFUNDEN');
    assert.equal((await speichere(A, { name: 'ä'.repeat(100) })).status, 201);
  });

  await t.test('höchstens 50 Auswertungen, auch bei gleichzeitigen Anfragen', async () => {
    const vorher = (await lies('auswertungen')).length;
    const antworten = await Promise.all(Array.from({ length: 50 }, () => speichere(A)));
    assert.equal(antworten.filter((a) => a.status === 201).length, 50 - vorher);
    antworten.filter((a) => a.status !== 201).forEach((a) => istFehler(a, 409, 'LIMIT_ERREICHT'));
    assert.equal((await lies('auswertungen')).length, 50);
    assert.equal((await speichere(B)).status, 201, 'das Limit gilt je Person');
  });

  await t.test('gesperrtes Konto bekommt überall 403', async () => {
    await abfrage(`UPDATE dbo.benutzer SET ist_aktiv = 0 WHERE principal_id = N'${B}'`);
    for (const name of Object.keys(ENDPUNKTE)) {
      istFehler(await rufe(B, ...name.split(' ')), 403, 'KONTO_GESPERRT', name);
    }
  });
});
