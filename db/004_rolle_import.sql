-- MS-80: Rechte für die Import-Functions (Pflichtenheft Kap. 3.3, Verbindung 5).
-- Wiederholt ausführbar. Voraussetzung: 001_schema.sql
-- Die Importe dürfen Nachrichten, Kurse, Bewertungen und Scores schreiben, aber nichts löschen.
-- Auf Benutzerdaten (benutzer, einstellung, beobachtung, auswertung) haben sie keinen Zugriff.
SET XACT_ABORT ON;
SET NOCOUNT ON;

IF DATABASE_PRINCIPAL_ID(N'rolle_import') IS NULL
    EXEC (N'CREATE ROLE rolle_import');

GRANT SELECT ON dbo.wertpapier      TO rolle_import;
GRANT SELECT ON dbo.lexikon_eintrag TO rolle_import;
GRANT SELECT, INSERT, UPDATE ON dbo.import_lauf TO rolle_import;
GRANT SELECT, INSERT, UPDATE ON dbo.nachricht   TO rolle_import;
GRANT SELECT, INSERT, UPDATE ON dbo.bewertung   TO rolle_import;
GRANT SELECT, INSERT, UPDATE ON dbo.kurs        TO rolle_import;
GRANT SELECT, INSERT, UPDATE ON dbo.score_tag   TO rolle_import;
