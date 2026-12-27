// Lädt die Testdaten oder entfernt sie wieder:
//   node laden.js
//   node laden.js --entfernen
import { entferne, lade } from './testdaten.js';
import { verbinde } from './verbindung.js';

const argumente = process.argv.slice(2);
if (argumente.some((a) => a !== '--entfernen')) {
  console.error('Unbekannte Option. Erlaubt ist nur --entfernen.');
  process.exit(1);
}

let pool;
try {
  pool = await verbinde();
  console.log(`Verbunden mit ${process.env.SQL_DATABASE} auf ${process.env.SQL_SERVER}`);
  if (argumente.length) {
    const e = await entferne(pool);
    console.log(`Entfernt: ${e.nachrichten} Nachrichten und ${e.kurse} Kurse. Echte Daten sind unverändert.`);
    if (e.tageswerte) console.log('Achtung: score_tag enthält noch Tageswerte. Bitte die Scores neu berechnen.');
  } else {
    const { nachrichten: n, kurse: k } = await lade(pool);
    console.log(`Nachrichten: ${n.neu} neu, ${n.vorhanden} schon vorhanden`);
    console.log(`Kurse: ${k.neu} neu, ${k.vorhanden} schon vorhanden`);
  }
} catch (err) {
  console.error(`Abgebrochen, es wurde nichts geändert: ${err.message}`);
  process.exitCode = 1;
} finally {
  await pool?.close();
}
