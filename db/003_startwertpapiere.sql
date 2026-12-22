-- MS-31: Startauswahl der Wertpapiere (Pflichtenheft Kap. 5).
-- Wiederholt ausführbar: Vorhandene Ticker werden nicht verändert. Voraussetzung: 001_schema.sql
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

INSERT INTO dbo.wertpapier (ticker, name, typ, markt, waehrung, suchbegriffe)
SELECT neu.ticker, neu.name, neu.typ, neu.markt, neu.waehrung, neu.suchbegriffe
FROM (VALUES
    (N'NVDA', N'NVIDIA Corp.',        N'Aktie', N'NASDAQ',    'USD', N'Nvidia'),
    (N'MSFT', N'Microsoft Corp.',     N'Aktie', N'NASDAQ',    'USD', N'Microsoft'),
    (N'SAP',  N'SAP SE (US-Listing)', N'Aktie', N'NYSE',      'USD', N'SAP SE'),
    (N'SPY',  N'SPDR S&P 500 ETF',    N'ETF',   N'NYSE Arca', 'USD', N'S&P 500, SPDR S&P 500'),
    (N'TSLA', N'Tesla Inc.',          N'Aktie', N'NASDAQ',    'USD', N'Tesla')
) AS neu (ticker, name, typ, markt, waehrung, suchbegriffe)
WHERE NOT EXISTS (SELECT 1 FROM dbo.wertpapier AS w WHERE w.ticker = neu.ticker);
