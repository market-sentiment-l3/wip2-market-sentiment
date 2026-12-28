-- MS-80: Rechte für die API der Static Web App (Pflichtenheft Kap. 3.3 und 6.1).
-- Wiederholt ausführbar. Voraussetzung: 001_schema.sql
-- Die API darf nur, was ihre Endpunkte brauchen (MS-33 bis MS-35). Braucht ein neuer Endpunkt mehr, kommt das
-- Recht in ein neues Skript. Welche Zeilen eine Person sieht, regelt zusätzlich 002_rls.sql.
SET XACT_ABORT ON;
SET NOCOUNT ON;

IF DATABASE_PRINCIPAL_ID(N'rolle_api') IS NULL
    EXEC (N'CREATE ROLE rolle_api');

-- Nur lesen: Diese Daten schreiben die Importe oder der Technical Lead.
GRANT SELECT ON dbo.wertpapier      TO rolle_api;
GRANT SELECT ON dbo.nachricht       TO rolle_api;
GRANT SELECT ON dbo.bewertung       TO rolle_api;
GRANT SELECT ON dbo.kurs            TO rolle_api;
GRANT SELECT ON dbo.score_tag       TO rolle_api;
GRANT SELECT ON dbo.import_lauf     TO rolle_api;
GRANT SELECT ON dbo.lexikon_eintrag TO rolle_api;

-- Login: Person anlegen und Zeitpunkt aktualisieren. Rolle und Sperre (ist_aktiv) kann die API nicht ändern.
GRANT SELECT, INSERT ON dbo.benutzer TO rolle_api;
GRANT UPDATE ON dbo.benutzer (letzter_login_am) TO rolle_api;

-- Eigene Daten der angemeldeten Person
GRANT SELECT, INSERT, DELETE ON dbo.beobachtung TO rolle_api;
GRANT SELECT, INSERT, UPDATE ON dbo.einstellung TO rolle_api;
GRANT SELECT, INSERT, DELETE ON dbo.auswertung  TO rolle_api; -- gespeicherte Auswertungen ändern sich nie (LF-18)
