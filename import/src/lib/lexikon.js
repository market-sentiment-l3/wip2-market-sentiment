export const VERSION = '1.0';
export const LM = 'Loughran-McDonald 1993-2025 (v1.0)';
export const PROJEKT = 'Projektgruppe L3 (v1.0)';

// CSV-Zeilen lesen; auch Anführungszeichen, Kommas und CRLF unterstützen.
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  function endCell() { row.push(cell); cell = ''; }
  function endRow() {
    endCell();
    if (row.some(value => value !== '')) rows.push(row);
    row = [];
  }
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === ',') endCell();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      endRow();
    } else cell += char;
  }
  if (quoted) throw new Error('CSV enthält ein nicht geschlossenes Anführungszeichen.');
  if (row.length || cell.length) endRow();
  return rows;
}

// Positive Jahreszahlen = aktive Kategorie; 0 oder negative Jahreszahl = nicht aktiv.
export function bereiteLexikonAuf(csv, projektbegriffe) {
  const [header, ...rows] = parseCsv(csv);
  if (!header) throw new Error('Leere CSV-Datei.');
  const indices = ['Word', 'Positive', 'Negative'].map(name => header.indexOf(name));
  if (indices.some(i => i < 0)) throw new Error('CSV benötigt Word, Positive und Negative.');
  const [w, p, n] = indices;
  const entries = new Map();
  function add(wort, polaritaet, herkunft) {
    if (typeof wort !== 'string' || !wort.trim() || ![1, -1].includes(polaritaet) ||
        typeof herkunft !== 'string' || !herkunft.trim()) {
      throw new Error('Ungültiger Lexikoneintrag.');
    }
    wort = wort.trim().toLowerCase().replace(/\s+/g, ' ');
    if (wort.length > 60 || herkunft.length > 50) throw new Error('Datenbankfeld zu lang: ' + wort);
    if (entries.has(wort)) throw new Error('Doppelter aktiver Begriff: ' + wort);
    entries.set(wort, { begriff: wort, sprache: 'en', polaritaet, herkunft });
  }
  for (const row of rows) {
    if (row.length !== header.length) throw new Error('Ungültige CSV-Zeile.');
    if (![row[p], row[n]].every(value => /^-?\d+$/.test(value.trim()))) {
      throw new Error('Ungültige Kategorie bei ' + row[w]);
    }
    const positiv = Number(row[p]) > 0;
    const negativ = Number(row[n]) > 0;
    if (positiv && negativ) throw new Error('Widersprüchliche Polarität: ' + row[w]);
    if (positiv || negativ) add(row[w], positiv ? 1 : -1, LM);
  }
  if (!Array.isArray(projektbegriffe)) throw new Error('Projektbegriffe müssen eine Liste sein.');
  for (const entry of projektbegriffe) add(entry.begriff, entry.polaritaet, PROJEKT);
  return [...entries.values()].sort((a, b) => a.begriff < b.begriff ? -1 : a.begriff > b.begriff ? 1 : 0);
}

export function zuCsv(entries) {
  const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
  return 'begriff,sprache,polaritaet,herkunft\n' +
    entries.map(e => [quote(e.begriff), quote(e.sprache), e.polaritaet, quote(e.herkunft)].join(',')).join('\n') + '\n';
}

// SQL-Import als lokale Datei. Keine Datenbankverbindung und keine Zugangsdaten im Skript.
// Für bestehende, abweichende Einträge wird abgebrochen, nicht überschrieben.
export function zuSql(entries) {
  if (!entries.length) throw new Error('Leeres Lexikon wird nicht importiert.');
  const literal = s => "N'" + s.replaceAll("'", "''") + "'";
  const chunks = [];
  for (let i = 0; i < entries.length; i += 500) {
    chunks.push('INSERT INTO #ms40_lexikon (begriff, sprache, polaritaet, herkunft) VALUES\n' +
      entries.slice(i, i + 500).map(e => {
        if (typeof e.begriff !== 'string' || e.begriff.length === 0 || e.begriff.length > 60 ||
          e.sprache !== 'en' || ![1, -1].includes(e.polaritaet) ||
          ![LM, PROJEKT].includes(e.herkunft)) throw new Error('Ungültiger Datenbankeintrag.');
        return '(' + [literal(e.begriff), literal(e.sprache), e.polaritaet, literal(e.herkunft)].join(', ') + ')';
      }).join(',\n') + ';');
  }
  return `-- MS-40: privater Import des Lexikons v${VERSION}.
-- Nur in der vorgesehenen Projektdatenbank mit Freigabe ausführen.
SET XACT_ABORT ON;
SET NOCOUNT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    CREATE TABLE #ms40_lexikon (
        begriff NVARCHAR(60) COLLATE DATABASE_DEFAULT NOT NULL,
        sprache CHAR(2) COLLATE DATABASE_DEFAULT NOT NULL,
        polaritaet SMALLINT NOT NULL CHECK (polaritaet IN (-1, 1)),
        herkunft NVARCHAR(50) COLLATE DATABASE_DEFAULT NOT NULL,
        PRIMARY KEY (begriff, sprache)
    );

${chunks.join('\n\n')}

    IF EXISTS (
        SELECT 1 FROM dbo.lexikon_eintrag AS z WITH (UPDLOCK, HOLDLOCK)
        JOIN #ms40_lexikon AS q ON q.begriff = z.begriff AND q.sprache = z.sprache
        WHERE z.polaritaet <> q.polaritaet OR z.herkunft <> q.herkunft
    )
        THROW 50001, 'Abweichende vorhandene Eintraege. Kein Import; bitte abstimmen.', 1;

    INSERT INTO dbo.lexikon_eintrag (begriff, sprache, polaritaet, herkunft)
    SELECT q.begriff, q.sprache, q.polaritaet, q.herkunft
    FROM #ms40_lexikon AS q
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.lexikon_eintrag AS z WITH (UPDLOCK, HOLDLOCK)
        WHERE z.begriff = q.begriff AND z.sprache = q.sprache
    );
    DECLARE @neu INT = @@ROWCOUNT;

    IF (SELECT COUNT(*) FROM dbo.lexikon_eintrag AS z
        JOIN #ms40_lexikon AS q ON q.begriff = z.begriff AND q.sprache = z.sprache
        AND q.polaritaet = z.polaritaet AND q.herkunft = z.herkunft) <> ${entries.length}
        THROW 50002, 'Anzahl importierter Eintraege stimmt nicht.', 1;

    COMMIT TRANSACTION;
    SELECT @neu AS neu_eingefuegt, ${entries.length} AS erwartete_lexikon_eintraege;
    SELECT z.herkunft, z.polaritaet, COUNT(*) AS anzahl
    FROM dbo.lexikon_eintrag AS z
    JOIN #ms40_lexikon AS q ON q.begriff = z.begriff AND q.sprache = z.sprache
    GROUP BY z.herkunft, z.polaritaet
    ORDER BY z.herkunft, z.polaritaet;
    DROP TABLE #ms40_lexikon;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
`;
}
