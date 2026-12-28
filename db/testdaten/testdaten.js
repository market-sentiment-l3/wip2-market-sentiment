// Liest, prüft, lädt und entfernt die Testdaten (MS-82, LF-25).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import sql from 'mssql';

const QUELLE_KURSE = 'TEST';

export function leseCsv(datei) {
  return parse(readFileSync(new URL(datei, import.meta.url), 'utf8'), { columns: true, skip_empty_lines: true });
}

// SHA-256 über normierte Überschrift, Datum und Wertpapier (Pflichtenheft LF-09)
export function inhaltHash(ueberschrift, zeitpunkt, wertpapierId) {
  const normiert = ueberschrift.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return createHash('sha256').update(`${normiert}|${zeitpunkt.slice(0, 10)}|${wertpapierId}`).digest('hex');
}

export function bereiteNachrichtenVor(zeilen, wertpapierIds, jetzt) {
  return zeilen.map((z, i) => {
    const id = wertpapierIds.get(z.ticker);
    if (!id) throw new Error(`nachrichten.csv, Datensatz ${i + 1}: Wertpapier „${z.ticker}“ fehlt in der Datenbank.`);
    if (!z.headline || Number.isNaN(Date.parse(z.datetime))) {
      throw new Error(`nachrichten.csv, Datensatz ${i + 1}: Überschrift oder gültiger Zeitpunkt fehlt.`);
    }
    const zeitpunkt = new Date(z.datetime).toISOString();
    return {
      wertpapier_id: id,
      ueberschrift: z.headline,
      zusammenfassung: z.summary || null,
      quelle: z.source || 'unbekannt',
      url: z.url || null,
      veroeffentlicht_am: zeitpunkt.slice(0, 19), // UTC
      sprache: z.sprache || null,
      inhalt_hash: inhaltHash(z.headline, zeitpunkt, id),
      qualitaet: z.summary && z.source && z.url ? 'ok' : 'unvollstaendig',
    };
  }).filter((n) => n.veroeffentlicht_am <= jetzt.toISOString().slice(0, 19));
}

export function bereiteKurseVor(zeilen, wertpapierIds, jetzt) {
  const vortag = new Map();
  return zeilen.map((z, i) => {
    const id = wertpapierIds.get(z.ticker);
    const schlusskurs = Number(z.schlusskurs);
    if (!id) throw new Error(`kurse.csv, Datensatz ${i + 1}: Wertpapier „${z.ticker}“ fehlt in der Datenbank.`);
    if (!(schlusskurs > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(z.handelstag)) {
      throw new Error(`kurse.csv, Datensatz ${i + 1}: Kurs oder Handelstag ist ungültig.`);
    }
    const vorher = vortag.get(id);
    vortag.set(id, schlusskurs);
    return {
      wertpapier_id: id,
      handelstag: z.handelstag,
      schlusskurs,
      veraenderung_prozent: vorher ? Number(((schlusskurs / vorher - 1) * 100).toFixed(3)) : null,
    };
  }).filter((k) => k.handelstag < jetzt.toISOString().slice(0, 10)); // der heutige Schlusskurs steht noch nicht fest
}

async function inTransaktion(pool, arbeit) {
  const transaktion = new sql.Transaction(pool);
  await transaktion.begin();
  try {
    const ergebnis = await arbeit(() => new sql.Request(transaktion));
    await transaktion.commit();
    return ergebnis;
  } catch (err) {
    await transaktion.rollback().catch(() => {}); // der erste Fehler ist der wichtige
    throw err;
  }
}

// Fügt nur hinzu, was fehlt. Vorhandene Nachrichten und Kurse bleiben unverändert, echte Kurse haben Vorrang.
export async function lade(pool, { jetzt = new Date() } = {}) {
  const { recordset } = await pool.request().query('SELECT ticker, wertpapier_id FROM dbo.wertpapier');
  const ids = new Map(recordset.map((w) => [w.ticker, w.wertpapier_id]));
  const nachrichten = bereiteNachrichtenVor(leseCsv('nachrichten.csv'), ids, jetzt);
  const kurse = bereiteKurseVor(leseCsv('kurse.csv'), ids, jetzt);

  return inTransaktion(pool, async (anfrage) => {
    const n = await anfrage().input('json', sql.NVarChar(sql.MAX), JSON.stringify(nachrichten)).query(`
      INSERT INTO dbo.nachricht (wertpapier_id, ueberschrift, zusammenfassung, quelle, quelle_typ, url,
                                 veroeffentlicht_am, sprache, inhalt_hash, qualitaet, ist_testdaten)
      SELECT j.wertpapier_id, j.ueberschrift, j.zusammenfassung, j.quelle, N'TEST', j.url,
             j.veroeffentlicht_am, j.sprache, j.inhalt_hash, j.qualitaet, 1
      FROM OPENJSON(@json) WITH (
        wertpapier_id INT, ueberschrift NVARCHAR(500), zusammenfassung NVARCHAR(2000), quelle NVARCHAR(100),
        url NVARCHAR(1000), veroeffentlicht_am DATETIME2, sprache CHAR(2), inhalt_hash CHAR(64), qualitaet NVARCHAR(20)
      ) AS j
      WHERE NOT EXISTS (SELECT 1 FROM dbo.nachricht AS n
                        WHERE n.wertpapier_id = j.wertpapier_id AND n.inhalt_hash = j.inhalt_hash)`);
    const k = await anfrage().input('json', sql.NVarChar(sql.MAX), JSON.stringify(kurse))
      .input('quelle', sql.NVarChar(50), QUELLE_KURSE).query(`
      INSERT INTO dbo.kurs (wertpapier_id, handelstag, schlusskurs, veraenderung_prozent, quelle, ist_testdaten)
      SELECT j.wertpapier_id, j.handelstag, j.schlusskurs, j.veraenderung_prozent, @quelle, 1
      FROM OPENJSON(@json) WITH (
        wertpapier_id INT, handelstag DATE, schlusskurs DECIMAL(12,4), veraenderung_prozent DECIMAL(7,3)
      ) AS j
      WHERE NOT EXISTS (SELECT 1 FROM dbo.kurs AS k
                        WHERE k.wertpapier_id = j.wertpapier_id AND k.handelstag = j.handelstag)`);
    return {
      nachrichten: { neu: n.rowsAffected[0], vorhanden: nachrichten.length - n.rowsAffected[0] },
      kurse: { neu: k.rowsAffected[0], vorhanden: kurse.length - k.rowsAffected[0] },
    };
  });
}

// Löscht nur Zeilen mit ist_testdaten = 1. Bewertungen dieser Nachrichten löscht die Datenbank mit.
export async function entferne(pool) {
  return inTransaktion(pool, async (anfrage) => {
    const n = await anfrage().query('DELETE FROM dbo.nachricht WHERE ist_testdaten = 1');
    const k = await anfrage().query('DELETE FROM dbo.kurs WHERE ist_testdaten = 1');
    const s = await anfrage().query('SELECT COUNT(*) AS anzahl FROM dbo.score_tag');
    return { nachrichten: n.rowsAffected.at(-1), kurse: k.rowsAffected.at(-1), tageswerte: s.recordset[0].anzahl };
  });
}
