-- MS-36/MS-38: Aggregierte Anzahl beobachtender Nutzer je Wertpapier.
-- Der Import sieht dadurch nur, welche Ticker mindestens einmal beobachtet werden,
-- nicht aber Benutzer-IDs oder persönliche Beobachtungslisten.
-- Wiederholt ausführbar; vorhandene Zähler werden nicht erneut addiert.
--
-- WICHTIG: Die vorhandene RLS-Policy sec.nutzerfilter filtert auch für dbo/db_owner.
-- Für den einmaligen Abgleich wird sie innerhalb derselben Transaktion kurz deaktiviert
-- und vor dem Commit wieder aktiviert. Bei einem Fehler rollt SQL auch den Policy-Status zurück.
SET XACT_ABORT ON;
SET NOCOUNT ON;

DECLARE @rlsWarAktiv BIT = 0;

BEGIN TRY
    BEGIN TRANSACTION;

    IF EXISTS (
        SELECT 1
          FROM sys.security_policies AS p
          JOIN sys.schemas AS s ON s.schema_id = p.schema_id
         WHERE s.name = N'sec'
           AND p.name = N'nutzerfilter'
           AND p.is_enabled = 1
    )
    BEGIN
        SET @rlsWarAktiv = 1;
        ALTER SECURITY POLICY sec.nutzerfilter WITH (STATE = OFF);
    END;

    IF OBJECT_ID(N'dbo.import_wertpapier', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.import_wertpapier (
            wertpapier_id        INT NOT NULL CONSTRAINT PK_import_wertpapier PRIMARY KEY
                                 CONSTRAINT FK_import_wertpapier_wertpapier REFERENCES dbo.wertpapier(wertpapier_id),
            anzahl_beobachtungen INT NOT NULL CONSTRAINT CK_import_wertpapier_anzahl CHECK (anzahl_beobachtungen >= 0)
        );
    END;

    -- Initialer Abgleich. Nur der technische Zähler wird gespeichert, keine Nutzer-IDs.
    INSERT dbo.import_wertpapier (wertpapier_id, anzahl_beobachtungen)
    SELECT b.wertpapier_id, COUNT(*)
      FROM dbo.beobachtung AS b
     GROUP BY b.wertpapier_id
    HAVING NOT EXISTS (
        SELECT 1
          FROM dbo.import_wertpapier AS i
         WHERE i.wertpapier_id = b.wertpapier_id
    );

    IF DATABASE_PRINCIPAL_ID(N'rolle_import') IS NOT NULL
        GRANT SELECT ON dbo.import_wertpapier TO rolle_import;

    -- Künftige Änderungen an Beobachtungslisten aktualisieren ausschließlich den Zähler.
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

    IF @rlsWarAktiv = 1
        ALTER SECURITY POLICY sec.nutzerfilter WITH (STATE = ON);

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
