-- MS-36/MS-38: Aggregierte Anzahl beobachtender Nutzer je Wertpapier.
-- Der Import sieht dadurch nur, welche Ticker mindestens einmal beobachtet werden,
-- nicht aber Benutzer-IDs oder persönliche Beobachtungslisten.
-- Wiederholt ausführbar; vorhandene Zähler werden nicht erneut addiert.
SET XACT_ABORT ON;
SET NOCOUNT ON;

IF OBJECT_ID(N'dbo.import_wertpapier', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.import_wertpapier (
        wertpapier_id        INT NOT NULL CONSTRAINT PK_import_wertpapier PRIMARY KEY
                             CONSTRAINT FK_import_wertpapier_wertpapier REFERENCES dbo.wertpapier(wertpapier_id),
        anzahl_beobachtungen INT NOT NULL CONSTRAINT CK_import_wertpapier_anzahl CHECK (anzahl_beobachtungen >= 0)
    );
END;

-- Einmaliger Abgleich bestehender Beobachtungen. Das Migrationsskript wird administrativ ausgeführt.
INSERT dbo.import_wertpapier (wertpapier_id, anzahl_beobachtungen)
SELECT b.wertpapier_id, COUNT(*)
  FROM dbo.beobachtung AS b
 GROUP BY b.wertpapier_id
HAVING NOT EXISTS (
    SELECT 1 FROM dbo.import_wertpapier AS i WHERE i.wertpapier_id = b.wertpapier_id
);

IF DATABASE_PRINCIPAL_ID(N'rolle_import') IS NOT NULL
    GRANT SELECT ON dbo.import_wertpapier TO rolle_import;

-- Der Trigger aktualisiert nur einen anonymisierten Zähler. EXECUTE AS OWNER erlaubt
-- die Pflege der Aggregattabelle, ohne der API zusätzliche Schreibrechte darauf zu geben.
EXEC(N'
CREATE OR ALTER TRIGGER dbo.trg_beobachtung_import_zaehler
ON dbo.beobachtung
WITH EXECUTE AS OWNER
AFTER INSERT, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    ;WITH aenderungen AS (
        SELECT wertpapier_id, SUM(delta) AS delta
          FROM (
                SELECT wertpapier_id, COUNT(*) AS delta
                  FROM inserted
                 GROUP BY wertpapier_id
                UNION ALL
                SELECT wertpapier_id, -COUNT(*) AS delta
                  FROM deleted
                 GROUP BY wertpapier_id
          ) AS bewegungen
         GROUP BY wertpapier_id
    )
    MERGE dbo.import_wertpapier WITH (HOLDLOCK) AS ziel
    USING aenderungen AS quelle
       ON ziel.wertpapier_id = quelle.wertpapier_id
    WHEN MATCHED THEN
        UPDATE SET anzahl_beobachtungen = ziel.anzahl_beobachtungen + quelle.delta
    WHEN NOT MATCHED BY TARGET AND quelle.delta > 0 THEN
        INSERT (wertpapier_id, anzahl_beobachtungen)
        VALUES (quelle.wertpapier_id, quelle.delta);
END;
');
