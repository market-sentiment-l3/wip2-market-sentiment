-- MS-31: Tabellen laut Pflichtenheft v0.3, Kap. 5 (Muss- und Soll-Umfang).
-- Wiederholt ausführbar: Vorhandene Tabellen und Daten bleiben unverändert.
-- Spätere Änderungen an einer Tabelle gehören in ein neues, nummeriertes Skript.
-- Alle Zeitpunkte sind UTC.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.benutzer', N'U') IS NULL
CREATE TABLE dbo.benutzer (
    benutzer_id       INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_benutzer PRIMARY KEY,
    principal_id      NVARCHAR(128) NOT NULL CONSTRAINT UQ_benutzer_principal UNIQUE,
    identity_provider NVARCHAR(20)  NOT NULL CONSTRAINT DF_benutzer_provider DEFAULT N'aad',
    anzeigename       NVARCHAR(100) NOT NULL,
    rolle             NVARCHAR(20)  NOT NULL CONSTRAINT DF_benutzer_rolle DEFAULT N'nutzer'
                      CONSTRAINT CK_benutzer_rolle CHECK (rolle IN (N'nutzer', N'admin')),
    ist_aktiv         BIT           NOT NULL CONSTRAINT DF_benutzer_aktiv DEFAULT 1,
    erstellt_am       DATETIME2     NOT NULL CONSTRAINT DF_benutzer_erstellt DEFAULT SYSUTCDATETIME(),
    letzter_login_am  DATETIME2     NULL
);

IF OBJECT_ID(N'dbo.wertpapier', N'U') IS NULL
CREATE TABLE dbo.wertpapier (
    wertpapier_id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_wertpapier PRIMARY KEY,
    ticker        NVARCHAR(12)  NOT NULL CONSTRAINT UQ_wertpapier_ticker UNIQUE,
    name          NVARCHAR(100) NOT NULL,
    typ           NVARCHAR(10)  NOT NULL CONSTRAINT CK_wertpapier_typ CHECK (typ IN (N'Aktie', N'ETF', N'Index')),
    markt         NVARCHAR(20)  NOT NULL,
    waehrung      CHAR(3)       NOT NULL,
    suchbegriffe  NVARCHAR(400) NULL, -- durch Komma getrennt, für die Zuordnung von Nachrichten (LF-08)
    ist_aktiv     BIT           NOT NULL CONSTRAINT DF_wertpapier_aktiv DEFAULT 1
);

IF OBJECT_ID(N'dbo.einstellung', N'U') IS NULL
CREATE TABLE dbo.einstellung (
    benutzer_id            INT       NOT NULL CONSTRAINT PK_einstellung PRIMARY KEY
                           CONSTRAINT FK_einstellung_benutzer REFERENCES dbo.benutzer (benutzer_id),
    standard_zeitraum_tage TINYINT   NOT NULL CONSTRAINT DF_einstellung_zeitraum DEFAULT 30
                           CONSTRAINT CK_einstellung_zeitraum CHECK (standard_zeitraum_tage IN (7, 30, 90)),
    standard_wertpapier_id INT       NULL CONSTRAINT FK_einstellung_wertpapier REFERENCES dbo.wertpapier (wertpapier_id),
    geaendert_am           DATETIME2 NOT NULL CONSTRAINT DF_einstellung_geaendert DEFAULT SYSUTCDATETIME()
);

-- Das Limit von 20 Einträgen je Nutzer prüft die API (LF-02).
IF OBJECT_ID(N'dbo.beobachtung', N'U') IS NULL
CREATE TABLE dbo.beobachtung (
    benutzer_id     INT       NOT NULL CONSTRAINT FK_beobachtung_benutzer REFERENCES dbo.benutzer (benutzer_id),
    wertpapier_id   INT       NOT NULL CONSTRAINT FK_beobachtung_wertpapier REFERENCES dbo.wertpapier (wertpapier_id),
    hinzugefuegt_am DATETIME2 NOT NULL CONSTRAINT DF_beobachtung_hinzugefuegt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_beobachtung PRIMARY KEY (benutzer_id, wertpapier_id)
);

-- Importprotokoll
IF OBJECT_ID(N'dbo.import_lauf', N'U') IS NULL
CREATE TABLE dbo.import_lauf (
    import_lauf_id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_import_lauf PRIMARY KEY,
    typ            NVARCHAR(20) NOT NULL CONSTRAINT CK_import_lauf_typ CHECK (typ IN (N'nachrichten', N'kurse')),
    quelle         NVARCHAR(50) NOT NULL,
    start          DATETIME2    NOT NULL CONSTRAINT DF_import_lauf_start DEFAULT SYSUTCDATETIME(),
    ende           DATETIME2    NULL,
    status         NVARCHAR(20) NOT NULL CONSTRAINT DF_import_lauf_status DEFAULT N'laeuft'
                   CONSTRAINT CK_import_lauf_status CHECK (status IN (N'laeuft', N'erfolgreich', N'teilweise', N'fehlerhaft')),
    gelesen        INT          NOT NULL CONSTRAINT DF_import_lauf_gelesen DEFAULT 0,
    gespeichert    INT          NOT NULL CONSTRAINT DF_import_lauf_gespeichert DEFAULT 0,
    duplikate      INT          NOT NULL CONSTRAINT DF_import_lauf_duplikate DEFAULT 0,
    fehlerhaft     INT          NOT NULL CONSTRAINT DF_import_lauf_fehlerhaft DEFAULT 0
);

IF OBJECT_ID(N'dbo.nachricht', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.nachricht (
        nachricht_id       BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_nachricht PRIMARY KEY,
        wertpapier_id      INT            NOT NULL CONSTRAINT FK_nachricht_wertpapier REFERENCES dbo.wertpapier (wertpapier_id),
        import_lauf_id     INT            NULL CONSTRAINT FK_nachricht_import_lauf REFERENCES dbo.import_lauf (import_lauf_id),
        ueberschrift       NVARCHAR(500)  NOT NULL,
        zusammenfassung    NVARCHAR(2000) NULL,
        quelle             NVARCHAR(100)  NOT NULL,
        quelle_typ         NVARCHAR(10)   NOT NULL CONSTRAINT CK_nachricht_quelle_typ CHECK (quelle_typ IN (N'API', N'RSS', N'TEST')),
        url                NVARCHAR(1000) NULL,
        -- Eine URL mit 1000 Zeichen ist zu lang für einen Index, deshalb wird ihr Hash geprüft.
        url_hash           AS CAST(HASHBYTES('SHA2_256', url) AS BINARY(32)) PERSISTED,
        veroeffentlicht_am DATETIME2      NOT NULL,
        importiert_am      DATETIME2      NOT NULL CONSTRAINT DF_nachricht_importiert DEFAULT SYSUTCDATETIME(),
        sprache            CHAR(2)        NULL,
        inhalt_hash        CHAR(64)       NOT NULL,
        ist_testdaten      BIT            NOT NULL CONSTRAINT DF_nachricht_testdaten DEFAULT 0,
        qualitaet          NVARCHAR(20)   NOT NULL CONSTRAINT DF_nachricht_qualitaet DEFAULT N'ok'
                           CONSTRAINT CK_nachricht_qualitaet CHECK (qualitaet IN (N'ok', N'unvollstaendig')),
        CONSTRAINT UQ_nachricht_inhalt UNIQUE (wertpapier_id, inhalt_hash)
    );
    -- Je Wertpapier eindeutig: Dieselbe Meldung darf mehreren Wertpapieren zugeordnet sein (LF-08).
    CREATE UNIQUE INDEX UX_nachricht_url ON dbo.nachricht (wertpapier_id, url_hash) WHERE url IS NOT NULL;
    CREATE INDEX IX_nachricht_zeit ON dbo.nachricht (wertpapier_id, veroeffentlicht_am DESC);
END;

IF OBJECT_ID(N'dbo.bewertung', N'U') IS NULL
CREATE TABLE dbo.bewertung (
    nachricht_id      BIGINT        NOT NULL CONSTRAINT FK_bewertung_nachricht REFERENCES dbo.nachricht (nachricht_id) ON DELETE CASCADE,
    verfahren         NVARCHAR(30)  NOT NULL,
    score             DECIMAL(4,3)  NOT NULL CONSTRAINT CK_bewertung_score CHECK (score BETWEEN -1 AND 1),
    klasse            NVARCHAR(10)  NOT NULL CONSTRAINT CK_bewertung_klasse CHECK (klasse IN (N'positiv', N'neutral', N'negativ')),
    treffer           NVARCHAR(MAX) NULL CONSTRAINT CK_bewertung_treffer CHECK (ISJSON(treffer) = 1),
    verfahren_version NVARCHAR(20)  NOT NULL,
    bewertet_am       DATETIME2     NOT NULL CONSTRAINT DF_bewertung_bewertet DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_bewertung PRIMARY KEY (nachricht_id, verfahren)
);

IF OBJECT_ID(N'dbo.kurs', N'U') IS NULL
CREATE TABLE dbo.kurs (
    wertpapier_id        INT           NOT NULL CONSTRAINT FK_kurs_wertpapier REFERENCES dbo.wertpapier (wertpapier_id),
    handelstag           DATE          NOT NULL,
    schlusskurs          DECIMAL(12,4) NOT NULL CONSTRAINT CK_kurs_schlusskurs CHECK (schlusskurs > 0),
    veraenderung_prozent DECIMAL(7,3)  NULL, -- am ersten Handelstag gibt es keinen Vortag
    quelle               NVARCHAR(50)  NOT NULL,
    abgerufen_am         DATETIME2     NOT NULL CONSTRAINT DF_kurs_abgerufen DEFAULT SYSUTCDATETIME(),
    ist_testdaten        BIT           NOT NULL CONSTRAINT DF_kurs_testdaten DEFAULT 0,
    CONSTRAINT PK_kurs PRIMARY KEY (wertpapier_id, handelstag)
);

IF OBJECT_ID(N'dbo.score_tag', N'U') IS NULL
CREATE TABLE dbo.score_tag (
    wertpapier_id     INT          NOT NULL CONSTRAINT FK_score_tag_wertpapier REFERENCES dbo.wertpapier (wertpapier_id),
    tag               DATE         NOT NULL,
    nachrichten_score DECIMAL(5,2) NULL CONSTRAINT CK_score_tag_nachrichten CHECK (nachrichten_score BETWEEN 0 AND 100),
    kurs_score        DECIMAL(5,2) NULL CONSTRAINT CK_score_tag_kurs CHECK (kurs_score BETWEEN 0 AND 100),
    gesamt_score      DECIMAL(5,2) NULL CONSTRAINT CK_score_tag_gesamt CHECK (gesamt_score BETWEEN 0 AND 100),
    anzahl            INT          NOT NULL CONSTRAINT DF_score_tag_anzahl DEFAULT 0,
    anzahl_pos        INT          NOT NULL CONSTRAINT DF_score_tag_pos DEFAULT 0,
    anzahl_neu        INT          NOT NULL CONSTRAINT DF_score_tag_neu DEFAULT 0, -- neutral
    anzahl_neg        INT          NOT NULL CONSTRAINT DF_score_tag_neg DEFAULT 0,
    ist_auffaellig    BIT          NOT NULL CONSTRAINT DF_score_tag_auffaellig DEFAULT 0,
    berechnet_am      DATETIME2    NOT NULL CONSTRAINT DF_score_tag_berechnet DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_score_tag PRIMARY KEY (wertpapier_id, tag)
);

IF OBJECT_ID(N'dbo.auswertung', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.auswertung (
        auswertung_id     INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_auswertung PRIMARY KEY,
        benutzer_id       INT           NOT NULL CONSTRAINT FK_auswertung_benutzer REFERENCES dbo.benutzer (benutzer_id),
        wertpapier_id     INT           NOT NULL CONSTRAINT FK_auswertung_wertpapier REFERENCES dbo.wertpapier (wertpapier_id),
        bezeichnung       NVARCHAR(100) NOT NULL,
        von               DATE          NOT NULL,
        bis               DATE          NOT NULL,
        gesamt_score      DECIMAL(5,2)  NULL,
        nachrichten_score DECIMAL(5,2)  NULL,
        kurs_score        DECIMAL(5,2)  NULL,
        anzahl            INT           NOT NULL,
        anteil_pos        DECIMAL(5,4)  NULL, -- 0 bis 1, z. B. 0.4600 für 46 %
        anteil_neu        DECIMAL(5,4)  NULL, -- neutral
        anteil_neg        DECIMAL(5,4)  NULL,
        trend_punkte      DECIMAL(5,2)  NULL,
        gewichtung        NVARCHAR(200) NOT NULL CONSTRAINT CK_auswertung_gewichtung CHECK (ISJSON(gewichtung) = 1),
        verfahren_version NVARCHAR(20)  NOT NULL,
        gespeichert_am    DATETIME2     NOT NULL CONSTRAINT DF_auswertung_gespeichert DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_auswertung_zeitraum CHECK (von <= bis)
    );
    CREATE INDEX IX_auswertung_benutzer ON dbo.auswertung (benutzer_id, gespeichert_am DESC);
END;

IF OBJECT_ID(N'dbo.lexikon_eintrag', N'U') IS NULL
CREATE TABLE dbo.lexikon_eintrag (
    begriff    NVARCHAR(60) NOT NULL,
    sprache    CHAR(2)      NOT NULL CONSTRAINT DF_lexikon_sprache DEFAULT 'en',
    polaritaet SMALLINT     NOT NULL CONSTRAINT CK_lexikon_polaritaet CHECK (polaritaet IN (-1, 1)),
    herkunft   NVARCHAR(50) NOT NULL,
    CONSTRAINT PK_lexikon_eintrag PRIMARY KEY (begriff, sprache)
);

COMMIT TRANSACTION;
