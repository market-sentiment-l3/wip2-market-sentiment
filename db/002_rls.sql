-- MS-31: Row-Level Security für benutzerbezogene Tabellen (LF-04, Pflichtenheft Kap. 6.1).
-- Wiederholt ausführbar. Voraussetzung: 001_schema.sql
--
-- Die API setzt vor jeder Abfrage die ID des angemeldeten Nutzers:
--   EXEC sp_set_session_context @key = N'benutzer_id', @value = @id, @read_only = 1;
-- Ohne diese ID liefern die Tabellen keine Zeilen. Das gilt auch für Administratoren.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

BEGIN TRANSACTION;

IF SCHEMA_ID(N'sec') IS NULL
    EXEC (N'CREATE SCHEMA sec');

IF OBJECT_ID(N'sec.fn_nur_eigene', N'IF') IS NULL
    EXEC (N'CREATE FUNCTION sec.fn_nur_eigene (@benutzer_id INT) RETURNS TABLE WITH SCHEMABINDING AS
            RETURN SELECT 1 AS ok WHERE @benutzer_id = CAST(SESSION_CONTEXT(N''benutzer_id'') AS INT)');

-- FILTER: fremde Zeilen sind unsichtbar. BLOCK: Zeilen für andere Nutzer lassen sich nicht anlegen.
IF NOT EXISTS (SELECT 1 FROM sys.security_policies WHERE object_id = OBJECT_ID(N'sec.nutzerfilter'))
    EXEC (N'CREATE SECURITY POLICY sec.nutzerfilter
            ADD FILTER PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.beobachtung,
            ADD BLOCK  PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.beobachtung AFTER INSERT,
            ADD BLOCK  PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.beobachtung AFTER UPDATE,
            ADD FILTER PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.einstellung,
            ADD BLOCK  PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.einstellung AFTER INSERT,
            ADD BLOCK  PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.einstellung AFTER UPDATE,
            ADD FILTER PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.auswertung,
            ADD BLOCK  PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.auswertung AFTER INSERT,
            ADD BLOCK  PREDICATE sec.fn_nur_eigene(benutzer_id) ON dbo.auswertung AFTER UPDATE
            WITH (STATE = ON)');

COMMIT TRANSACTION;
