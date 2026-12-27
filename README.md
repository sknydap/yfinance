# Spreadsheets Financial Data

Pull historical financial statements, valuation measures and share prices into Google Sheets from Yahoo Finance, with a sidebar or with custom formulas. No API key or server is needed.
 
> **Unofficial.** Not affiliated with Yahoo or Google. Data comes from unofficial Yahoo Finance endpoints that can change or stop working without notice. Read the [disclaimer](DISCLAIMER.md) before use.
 
## Contents
[Features](#features) · [Installation](#installation) · [Quick start](#quick-start) · [Sidebar](#sidebar) · [Functions](#functions) · [Fields](#fields) · [Calculations](#calculations) · [Troubleshooting](#troubleshooting) · [Limitations](#limitations) · [Disclaimer](#disclaimer)
 
## Features
- **Sidebar** that guides you through market, companies, fields and period.
- **Company search** limited to the market you choose.
- **384 fields**: 103 Income Statement, 149 Balance Sheet, 123 Cash Flow and 9 Valuation, each with a short description.
- **Result sheets** with one row per company and period, plus a status column.
- **Custom formulas**: `YFINANCE`, `YPRICE`, `YHISTORY`.
- **Resume** after rate limiting.
- Missing values stay blank, never zero.
 
## Installation
1. Open a Google Sheet, then **Extensions → Apps Script**.
2. Create these files and paste in the code from the `src` folder:
 
| Apps Script file | Type | Source |
|---|---|---|
| `Main Code` | Script | `src/Main_Code.gs` |
| `Menu` | Script | `src/Menu.gs` |
| `Sidebar` | HTML | `src/Sidebar.html` |
 
The HTML file must be named exactly `Sidebar`.
 
3. Click **Save** and reload the spreadsheet.
4. Choose **Financial Data → Open panel**.
5. On first use, review and approve the permissions Google asks for. The script reads and writes your spreadsheet, shows a sidebar and connects to Yahoo.
 
## Quick start
1. Market: **Indonesia**.
2. Companies: search `BBCA` and click the result.
3. Fields: tick **Total Assets** and **Net Income**.
4. Period: **Annual**, 2022 to 2025.
5. Click **Get data**.
 
## Sidebar
 
### 1. Market
United States, London, Indonesia, Tokyo, Hong Kong, Singapore, Malaysia, Australia, India (NSE), Germany (XETRA), Paris and Toronto. Changing the market removes companies from the previous one.
 
### 2. Companies
- Search by name or ticker.
- Type several tickers separated by commas and press **Enter**.
- **Use selected cells** reads tickers from your highlighted cells.
- Outside the US, a ticker without a suffix gets it automatically (`UNVR` → `UNVR.JK`).
 
### 3. Fields
Pick a statement, filter by name and tick fields. Selections are kept when you switch statements.
 
### 4. Period
Annual or Quarterly, a year range, and an optional period-end share price.
 
### Output
**Get data** creates a sheet named `Results MMdd-HHmmss` with these columns: Ticker, Year, Period end, Report currency, Status, Close price and Price currency (optional), then your fields.
 
| Status | Meaning |
|---|---|
| Complete | All requested values were found |
| Financials missing | One or more fields are blank |
| Price missing | No price near the period end |
| Rate limited, retry | Wait, then click **Resume** |
| Error: ... | The request for that ticker failed |
 
### Formulas
Open **Formulas** to preview or copy them. To insert a formula table, select an empty cell and click **Insert formulas** (up to 50 companies; the **To** year is used).
 
## Functions
Examples use `;` as the separator. Use `,` if your spreadsheet locale is US or UK.
 
### `YFINANCE(ticker; field; period; year)`
| Argument | Required | Notes |
|---|---|---|
| ticker | Yes | e.g. `AAPL`, `BBCA.JK` |
| field | Yes | A field name or a header range |
| period | No | `Annual` (default), `Quarterly`, `Trailing` |
| year | No | Latest value if omitted |
 
```
=YFINANCE("BBCA.JK";"TotalAssets";"Annual";2025)
=YFINANCE(A2;"Revenue";"Quarterly")
=YFINANCE($A2;$B$1:$D$1;"Annual";2025)
```
Shortcuts: `Revenue`, `TotalLiabilities`, `SharesOutstanding`, `Currency`.
 
### `YPRICE(ticker; date; column)`
Price on or before a date, looking back up to 14 days. Columns: `open`, `high`, `low`, `close` (default), `adjclose`, `volume`.
```
=YPRICE("UNVR.JK")
=YPRICE("UNVR.JK";DATE(2025;12;31))
```
 
### `YHISTORY(ticker; from; to; interval)`
A price table. Interval: `1d` (default), `1wk`, `1mo`. Leave empty cells below and to the right.
```
=YHISTORY("UNVR.JK";DATE(2025;1;1);DATE(2025;12;31);"1mo")
```
 
## Fields
See [docs/FIELDS.md](docs/FIELDS.md). Availability differs by company, and Yahoo usually provides only a few recent years.
 
## Calculations
Put all values in the same currency first.
 
| Measure | Formula |
|---|---|
| Return on assets | `NetIncome / TotalAssets` |
| Debt to equity | `TotalDebt / StockholdersEquity` |
| Market cap at period end | Close price × `OrdinarySharesNumber` |
| Tobin's Q (approximation) | (Market cap + `TotalLiabilitiesNetMinorityInterest`) / `TotalAssets` |
 
Check companies with stock splits: past prices are split-adjusted, while older share counts may not be. London prices are often in pence (GBp).
 
## Troubleshooting
| Problem | What to do |
|---|---|
| `HTTP 429` | Too many requests. Wait, then retry with fewer rows |
| `No data` | Yahoo has no value for that field, year or company |
| `Unknown field` | Check the spelling in [docs/FIELDS.md](docs/FIELDS.md) |
| `#NAME?` | Save the script and reload the spreadsheet |
| Menu missing | Reload the spreadsheet |
| A company is not in search | Type its ticker with the market suffix |
 
## Limitations
- Data can be missing, delayed or wrong. Verify important figures against official filings.
- Statement results are cached for up to 6 hours.
- Large requests can hit rate limits or Apps Script quotas. Work in smaller batches.
- To freeze formula results, use **Paste special → Values only**.
 
## Contributing
Bug reports and suggestions are welcome through GitHub Issues. Include the ticker, field, period and error message, and leave out private spreadsheet links and data.
 
## Disclaimer
This tool only requests data from Yahoo Finance; it does not create or verify it. Yahoo's Terms of Service restrict automated access, and you are responsible for complying with them. Nothing here is financial or legal advice. See [DISCLAIMER.md](DISCLAIMER.md).
 
## License and credits
[PolyForm Noncommercial License 1.0.0](LICENSE): free for noncommercial use; commercial use is not permitted. Statement field names come from [yfinance](https://github.com/ranaroussi/yfinance) (Apache License 2.0). Built with assistance from Claude (Anthropic).
 
