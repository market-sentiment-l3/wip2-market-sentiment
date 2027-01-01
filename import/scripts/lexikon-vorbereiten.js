import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bereiteLexikonAuf, zuCsv, zuSql, VERSION } from '../src/lib/lexikon.js';

async function main() {
  const [input, outputDir] = process.argv.slice(2);
  if (!input || !outputDir) {
    throw new Error('Aufruf: node import/scripts/lexikon-vorbereiten.js <Original-CSV> <privater-Ausgabeordner>');
  }
  // Lizenzierte Original- und Ausgabedaten sollen außerhalb des Repositorys liegen.
  const repo = fileURLToPath(new URL('../../', import.meta.url));
  for (const path of [input, outputDir]) {
    const rel = relative(repo, resolve(path));
    if (rel === '' || (rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel))) {
      throw new Error('Datei und Ausgabeordner müssen außerhalb des Projektordners liegen.');
    }
  }
  const csv = await readFile(input, 'utf8');
  const projektbegriffe = JSON.parse(await readFile(new URL('../data/projektbegriffe.json', import.meta.url), 'utf8'));
  const entries = bereiteLexikonAuf(csv, projektbegriffe);
  if (!entries.length) throw new Error('Es wurden keine Lexikoneinträge gefunden.');
  const sql = zuSql(entries);
  await mkdir(outputDir, {recursive: true});
  await writeFile(join(outputDir, 'lexikon_v1.0.csv'), zuCsv(entries), {encoding:'utf8', mode:0o600});
  await writeFile(join(outputDir, 'lexikon_v1.0.sql'), sql, {encoding:'utf8', mode:0o600});
  console.log('Version: ' + VERSION);
  console.log('Gesamt: ' + entries.length);
  console.log('Positiv: ' + entries.filter(e => e.polaritaet === 1).length);
  console.log('Negativ: ' + entries.filter(e => e.polaritaet === -1).length);
  console.log('Projektbegriffe: ' + projektbegriffe.length);
  console.log('Dateien erstellt in ' + resolve(outputDir) + ' (noch kein Datenbankimport).');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
