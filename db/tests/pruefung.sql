-- Prüft Schema, Startdaten und Row-Level Security. Legt Testnutzer an,
-- deshalb nur in einer Wegwerf-Datenbank ausführen (macht .github/workflows/db-test.yml).
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
IF CAST(SERVERPROPERTY('EngineEdition') AS INT) = 5
    THROW 50000, 'Abbruch: Dieses Skript darf nicht in Azure SQL laufen.', 1;

DECLARE @fehler INT = 0, @ok BIT, @a INT, @b INT, @nvda INT, @msft INT, @n INT;
DECLARE @lang NVARCHAR(1000) = N'https://example.org/' + REPLICATE(N'x', 980);

-- 1. Tabellen und Startwertpapiere
SELECT @n = COUNT(*) FROM sys.tables WHERE schema_id = SCHEMA_ID(N'dbo') AND name IN
    (N'benutzer', N'einstellung', N'wertpapier', N'beobachtung', N'nachricht', N'bewertung',
     N'kurs', N'score_tag', N'auswertung', N'import_lauf', N'lexikon_eintrag');
IF @n = 11 PRINT 'OK     11 Tabellen vorhanden' ELSE BEGIN PRINT CONCAT('FEHLER Tabellen: ', @n); SET @fehler += 1; END;
SELECT @n = COUNT(*) FROM dbo.wertpapier WHERE ticker IN (N'NVDA', N'MSFT', N'SAP', N'SPY', N'TSLA');
IF @n = 5 AND (SELECT COUNT(*) FROM dbo.wertpapier) = 5 PRINT 'OK     genau 5 Startwertpapiere' ELSE BEGIN PRINT 'FEHLER Startwertpapiere'; SET @fehler += 1; END;

-- 2. Row-Level Security mit zwei Nutzern
INSERT INTO dbo.benutzer (principal_id, anzeigename) VALUES (N'test-a', N'Test A'), (N'test-b', N'Test B');
SELECT @a = benutzer_id FROM dbo.benutzer WHERE principal_id = N'test-a';
SELECT @b = benutzer_id FROM dbo.benutzer WHERE principal_id = N'test-b';
SELECT @nvda = wertpapier_id FROM dbo.wertpapier WHERE ticker = N'NVDA';
SELECT @msft = wertpapier_id FROM dbo.wertpapier WHERE ticker = N'MSFT';

EXEC sp_set_session_context N'benutzer_id', @a;
INSERT INTO dbo.beobachtung (benutzer_id, wertpapier_id) VALUES (@a, @nvda), (@a, @msft);
INSERT INTO dbo.einstellung (benutzer_id) VALUES (@a);
INSERT INTO dbo.auswertung (benutzer_id, wertpapier_id, bezeichnung, von, bis, anzahl, gewichtung, verfahren_version)
VALUES (@a, @nvda, N'Test', '2026-11-03', '2026-12-02', 0, N'{"nachrichten":0.8,"kurse":0.2}', N'1.0');
IF (SELECT COUNT(*) FROM dbo.beobachtung) = 2 PRINT 'OK     Nutzer A sieht eigene Zeilen' ELSE BEGIN PRINT 'FEHLER Nutzer A sieht eigene Zeilen nicht'; SET @fehler += 1; END;

EXEC sp_set_session_context N'benutzer_id', @b;
IF (SELECT COUNT(*) FROM dbo.beobachtung) + (SELECT COUNT(*) FROM dbo.einstellung) + (SELECT COUNT(*) FROM dbo.auswertung) = 0
    PRINT 'OK     Nutzer B sieht nichts von A' ELSE BEGIN PRINT 'FEHLER Nutzer B sieht Daten von A'; SET @fehler += 1; END;
DELETE FROM dbo.auswertung;
SET @ok = 0;
BEGIN TRY INSERT INTO dbo.beobachtung (benutzer_id, wertpapier_id) SELECT @a, wertpapier_id FROM dbo.wertpapier WHERE ticker = N'SAP'; END TRY
BEGIN CATCH SET @ok = IIF(ERROR_NUMBER() = 33504, 1, 0); END CATCH;
IF @ok = 1 PRINT 'OK     Nutzer B kann nichts fuer A anlegen' ELSE BEGIN PRINT 'FEHLER Nutzer B schreibt fuer A'; SET @fehler += 1; END;

EXEC sp_set_session_context N'benutzer_id', NULL;
IF (SELECT COUNT(*) FROM dbo.beobachtung) = 0 PRINT 'OK     ohne Nutzer-ID keine Zeilen' ELSE BEGIN PRINT 'FEHLER Zeilen ohne Nutzer-ID sichtbar'; SET @fehler += 1; END;
EXEC sp_set_session_context N'benutzer_id', @a;
IF (SELECT COUNT(*) FROM dbo.auswertung) = 1 PRINT 'OK     B konnte Auswertung von A nicht loeschen' ELSE BEGIN PRINT 'FEHLER B hat Auswertung von A geloescht'; SET @fehler += 1; END;

-- 3. Duplikate (LF-08, LF-09)
INSERT INTO dbo.nachricht (wertpapier_id, ueberschrift, quelle, quelle_typ, url, veroeffentlicht_am, inhalt_hash, ist_testdaten)
VALUES (@nvda, N'Test', N'TEST', N'TEST', @lang, '2026-12-01', REPLICATE('a', 64), 1),
       (@msft, N'Test', N'TEST', N'TEST', @lang, '2026-12-01', REPLICATE('b', 64), 1),
       (@nvda, N'Ohne URL 1', N'TEST', N'TEST', NULL, '2026-12-01', REPLICATE('c', 64), 1),
       (@nvda, N'Ohne URL 2', N'TEST', N'TEST', NULL, '2026-12-01', REPLICATE('d', 64), 1);
PRINT 'OK     gleiche URL bei zwei Wertpapieren und mehrere Nachrichten ohne URL erlaubt';

-- 4. Diese Eingaben muss die Datenbank mit dem erwarteten Constraint ablehnen
DECLARE @faelle TABLE (nr INT IDENTITY, name NVARCHAR(60), erwartet NVARCHAR(60), befehl NVARCHAR(MAX));
DECLARE @neu NVARCHAR(400) = N'INSERT INTO dbo.nachricht (wertpapier_id, ueberschrift, quelle, quelle_typ, url, veroeffentlicht_am, inhalt_hash) VALUES (@w, N''x'', N''x'', N''API'', ';
INSERT INTO @faelle (name, erwartet, befehl) VALUES
 (N'gleiche URL, gleiches Wertpapier', N'UX_nachricht_url',        @neu + N'@url, ''2026-12-01'', REPLICATE(''e'', 64))'),
 (N'gleicher Inhalt-Hash',             N'UQ_nachricht_inhalt',     @neu + N'NULL, ''2026-12-01'', REPLICATE(''a'', 64))'),
 (N'Wertpapier doppelt beobachtet',    N'PK_beobachtung',          N'INSERT INTO dbo.beobachtung (benutzer_id, wertpapier_id) VALUES (@a, @w)'),
 (N'Zeitraum 15 Tage',                 N'CK_einstellung_zeitraum', N'UPDATE dbo.einstellung SET standard_zeitraum_tage = 15'),
 (N'Kurs 0',                           N'CK_kurs_schlusskurs',     N'INSERT INTO dbo.kurs (wertpapier_id, handelstag, schlusskurs, quelle) VALUES (@w, ''2026-12-01'', 0, N''x'')'),
 (N'Bewertung 1,5',                    N'CK_bewertung_score',      N'INSERT INTO dbo.bewertung (nachricht_id, verfahren, score, klasse, verfahren_version) SELECT MIN(nachricht_id), N''lexikon'', 1.5, N''positiv'', N''1.0'' FROM dbo.nachricht'),
 (N'Treffer kein JSON',                N'CK_bewertung_treffer',    N'INSERT INTO dbo.bewertung (nachricht_id, verfahren, score, klasse, treffer, verfahren_version) SELECT MIN(nachricht_id), N''lexikon'', 0.5, N''positiv'', N''kaputt'', N''1.0'' FROM dbo.nachricht');
DECLARE @i INT = 1, @name NVARCHAR(60), @erwartet NVARCHAR(60), @befehl NVARCHAR(MAX);
WHILE @i <= (SELECT MAX(nr) FROM @faelle)
BEGIN
    SELECT @name = name, @erwartet = erwartet, @befehl = befehl, @ok = 0 FROM @faelle WHERE nr = @i;
    BEGIN TRY EXEC sp_executesql @befehl, N'@w INT, @a INT, @url NVARCHAR(1000)', @nvda, @a, @lang; END TRY
    BEGIN CATCH SET @ok = IIF(CHARINDEX(@erwartet, ERROR_MESSAGE()) > 0, 1, 0); IF @ok = 0 PRINT ERROR_MESSAGE(); END CATCH;
    IF @ok = 1 PRINT CONCAT('OK     abgelehnt: ', @name) ELSE BEGIN PRINT CONCAT('FEHLER nicht wie erwartet abgelehnt: ', @name); SET @fehler += 1; END;
    SET @i += 1;
END;

-- 5. Rechte der Importe (MS-80)
CREATE USER test_import WITHOUT LOGIN;
ALTER ROLE rolle_import ADD MEMBER test_import;
EXECUTE AS USER = N'test_import';
SELECT @n = HAS_PERMS_BY_NAME(N'dbo.wertpapier', N'OBJECT', N'SELECT') + HAS_PERMS_BY_NAME(N'dbo.nachricht', N'OBJECT', N'INSERT')
          + HAS_PERMS_BY_NAME(N'dbo.kurs', N'OBJECT', N'UPDATE') + HAS_PERMS_BY_NAME(N'dbo.import_lauf', N'OBJECT', N'INSERT');
IF @n = 4 PRINT 'OK     Importe duerfen lesen und schreiben' ELSE BEGIN PRINT 'FEHLER Importen fehlen Rechte'; SET @fehler += 1; END;
SELECT @n = HAS_PERMS_BY_NAME(N'dbo.benutzer', N'OBJECT', N'SELECT') + HAS_PERMS_BY_NAME(N'dbo.beobachtung', N'OBJECT', N'SELECT')
          + HAS_PERMS_BY_NAME(N'dbo.einstellung', N'OBJECT', N'SELECT') + HAS_PERMS_BY_NAME(N'dbo.auswertung', N'OBJECT', N'SELECT')
          + HAS_PERMS_BY_NAME(N'dbo.nachricht', N'OBJECT', N'DELETE') + HAS_PERMS_BY_NAME(N'dbo.wertpapier', N'OBJECT', N'UPDATE');
IF @n = 0 PRINT 'OK     Importe sehen keine Benutzerdaten und loeschen nichts' ELSE BEGIN PRINT 'FEHLER Importe haben zu viele Rechte'; SET @fehler += 1; END;
REVERT;

-- 6. Rechte der API (MS-80): dieselben Befehle wie in api/src, danach alles zurückrollen
CREATE USER test_api WITHOUT LOGIN;
ALTER ROLE rolle_api ADD MEMBER test_api;
EXEC sp_set_session_context N'benutzer_id', @b;
SET @ok = 0;
BEGIN TRANSACTION;
EXECUTE AS USER = N'test_api';
BEGIN TRY
    MERGE dbo.benutzer WITH (HOLDLOCK) AS ziel
    USING (VALUES (N'test-b'), (N'test-c')) AS quelle (principal_id) ON ziel.principal_id = quelle.principal_id
    WHEN MATCHED THEN UPDATE SET letzter_login_am = SYSUTCDATETIME()
    WHEN NOT MATCHED THEN INSERT (principal_id, identity_provider, anzeigename, letzter_login_am)
        VALUES (quelle.principal_id, N'aad', N'Test C', SYSUTCDATETIME());
    SELECT @n = benutzer_id FROM dbo.benutzer WITH (UPDLOCK, HOLDLOCK) WHERE benutzer_id = @b;
    INSERT INTO dbo.beobachtung (benutzer_id, wertpapier_id) VALUES (@b, @nvda);
    MERGE dbo.einstellung AS ziel
    USING (SELECT @b AS benutzer_id) AS quelle ON ziel.benutzer_id = quelle.benutzer_id
    WHEN MATCHED THEN UPDATE SET standard_zeitraum_tage = 7, standard_wertpapier_id = @nvda, geaendert_am = SYSUTCDATETIME()
    WHEN NOT MATCHED THEN INSERT (benutzer_id, standard_zeitraum_tage, standard_wertpapier_id) VALUES (@b, 7, @nvda);
    UPDATE dbo.einstellung SET standard_wertpapier_id = NULL, geaendert_am = SYSUTCDATETIME() WHERE benutzer_id = @b;
    DELETE FROM dbo.beobachtung WHERE benutzer_id = @b AND wertpapier_id = @nvda;
    INSERT INTO dbo.auswertung (benutzer_id, wertpapier_id, bezeichnung, von, bis, anzahl, gewichtung, verfahren_version)
    OUTPUT inserted.auswertung_id
    VALUES (@b, @nvda, N'Test', '2026-11-03', '2026-12-02', 0, N'{"nachrichten":0.8,"kurse":0.2}', N'1.0');
    DELETE FROM dbo.auswertung WHERE benutzer_id = @b;
    SELECT @n = COUNT(*) FROM dbo.nachricht AS n LEFT JOIN dbo.bewertung AS b ON b.nachricht_id = n.nachricht_id;
    SELECT @n = (SELECT COUNT(*) FROM dbo.kurs) + (SELECT COUNT(*) FROM dbo.score_tag) + (SELECT COUNT(*) FROM dbo.import_lauf)
              + (SELECT COUNT(*) FROM dbo.lexikon_eintrag) + (SELECT COUNT(*) FROM dbo.wertpapier);
    SET @ok = 1;
END TRY
BEGIN CATCH PRINT ERROR_MESSAGE(); END CATCH;
REVERT;
IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
IF @ok = 1 PRINT 'OK     API darf alle noetigen Befehle ausfuehren' ELSE BEGIN PRINT 'FEHLER API fehlen Rechte'; SET @fehler += 1; END;

EXECUTE AS USER = N'test_api';
SELECT @n = HAS_PERMS_BY_NAME(N'dbo.benutzer', N'OBJECT', N'UPDATE', N'rolle', N'COLUMN')
          + HAS_PERMS_BY_NAME(N'dbo.benutzer', N'OBJECT', N'UPDATE', N'ist_aktiv', N'COLUMN')
          + HAS_PERMS_BY_NAME(N'dbo.benutzer', N'OBJECT', N'DELETE') + HAS_PERMS_BY_NAME(N'dbo.auswertung', N'OBJECT', N'UPDATE')
          + HAS_PERMS_BY_NAME(N'dbo.wertpapier', N'OBJECT', N'INSERT') + HAS_PERMS_BY_NAME(N'dbo.nachricht', N'OBJECT', N'INSERT')
          + HAS_PERMS_BY_NAME(N'dbo.bewertung', N'OBJECT', N'UPDATE') + HAS_PERMS_BY_NAME(N'dbo.kurs', N'OBJECT', N'INSERT')
          + HAS_PERMS_BY_NAME(N'dbo.score_tag', N'OBJECT', N'UPDATE') + HAS_PERMS_BY_NAME(N'dbo.nachricht', N'OBJECT', N'DELETE');
SELECT @i = HAS_PERMS_BY_NAME(N'dbo.benutzer', N'OBJECT', N'UPDATE', N'letzter_login_am', N'COLUMN');
REVERT;
IF @n = 0 AND @i = 1 PRINT 'OK     API kann Rollen, Sperren und Marktdaten nicht aendern' ELSE BEGIN PRINT 'FEHLER API hat falsche Rechte'; SET @fehler += 1; END;

IF @fehler > 0 THROW 50001, 'Mindestens eine Pruefung ist fehlgeschlagen.', 1;
PRINT 'Alle Pruefungen bestanden.';
