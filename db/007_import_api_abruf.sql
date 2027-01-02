-- MS-36: Persistente, atomare API-Kontingente über alle Import-Function-Instanzen.
-- Jeder Datensatz entspricht genau einem reservierten Provider-Aufruf (auch bei API-Fehlern).
SET XACT_ABORT ON;
SET NOCOUNT ON;

IF OBJECT_ID(N'dbo.import_api_abruf', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.import_api_abruf (
        import_api_abruf_id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_import_api_abruf PRIMARY KEY,
        quelle              NVARCHAR(30) NOT NULL,
        abgerufen_am        DATETIME2(3) NOT NULL CONSTRAINT DF_import_api_abruf_zeit DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_import_api_abruf_quelle_zeit
        ON dbo.import_api_abruf (quelle, abgerufen_am);
END;

IF DATABASE_PRINCIPAL_ID(N'rolle_import') IS NOT NULL
BEGIN
    GRANT SELECT, INSERT, DELETE ON dbo.import_api_abruf TO rolle_import;
END;
