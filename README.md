# Google Spreasheets Financial Data

> **Unofficial.** Not affiliated with Yahoo. Read the [disclaimer](DISCLAIMER.md) before use.

Pulls financial statements, valuation measures, and prices from Yahoo Finance into Google Sheets. It uses unofficial Yahoo endpoints, which can change or stop working without notice.

## 1. Setup

The code files are in the `src` folder.

1. In your spreadsheet, open **Extensions → Apps Script**.
2. Create three files and paste in the matching code:

| File in Apps Script | Type | Content |
|---|---|---|
| `Main Code` | Script | Functions and data fetching |
| `Menu` | Script | Menu and sidebar back end |
| `Sidebar` | HTML | Sidebar interface (the name must be exactly `Sidebar`) |

3. Make sure no other script in the project defines the same function names.
4. Click **Save**, reload the spreadsheet, then choose **Financial Data → Open panel**.
5. Approve the permissions on first use.

No field tab is needed. The field list is built into the code.

## 2. Using the panel

### Tickers
| Market | Format |
|---|---|
| United States | `AAPL` |
| Indonesia | `BBCA.JK` |
| London | `HSBA.L` |
| Tokyo | `7203.T` |
| Hong Kong | `0700.HK` |

**Choose a market first.** Search, selected cells and typed tickers only accept tickers from that market. Changing the market removes companies from the previous one. For markets other than the US, a ticker typed without a suffix gets it automatically (`UNVR` becomes `UNVR.JK`).

Then add companies in any of these ways:
- Search by name or ticker and click a result.
- Type several tickers separated by commas and press **Enter**.
- **Use selected cells** reads tickers from the highlighted cells.

### Getting data
1. Add companies.
2. Choose a statement and tick the fields. Selections are kept when you switch statements.
3. Choose Annual or Quarterly, the year range, and whether to include the period-end price.
4. Click **Get data**. A new `Results MMdd-HHmmss` sheet is created.

Output columns: Ticker, Year, Period end, Report currency, Status, Close price and Price currency (if ticked), then your fields.

| Status | Meaning |
|---|---|
| Complete | All requested values were found |
| Financials missing | One or more fields are blank |
| Price missing | No price near the period end |
| Rate limited, retry | Wait, then click **Resume** |
| Error: ... | The request for that ticker failed |

Missing values stay blank, never zero.

### Formulas
Open **Formulas** at the bottom of the panel to preview or copy the formulas. To insert them, select an empty cell and click **Insert formulas**. The limit is 50 companies. The **To** year is used.

### Documentation
A short function guide and a searchable field dictionary.

## 3. Functions

Examples use `;` as the separator. Use `,` if your spreadsheet locale is US or UK.

### YFINANCE(ticker; field; period; year)
Historical statement and valuation values. `period` is `Annual` (default), `Quarterly` or `Trailing`. Without `year`, the latest value is returned. With `Quarterly` and a year, you get the last quarter available in that year.

```
=YFINANCE("BBCA.JK";"TotalAssets";"Annual";2025)
=YFINANCE(A2;"Total Revenue";"Quarterly")
=YFINANCE($A2;$B$1:$D$1;"Annual";2025)
```

- Names ignore spaces and capital letters.
- Shortcuts: `Revenue`, `TotalLiabilities`, `SharesOutstanding`, `Currency` (report currency).
- A header range returns one row of values.
- Possible messages: `No data`, `Unknown field`.

### YPRICE(ticker; date; column)
Price on or before a date, looking back up to 14 days. Columns: `open`, `high`, `low`, `close` (default), `adjclose`, `volume`.

```
=YPRICE("UNVR.JK")
=YPRICE("UNVR.JK";DATE(2025;12;31);"close")
```

A date before the company was listed may return an HTTP error.

### YHISTORY(ticker; from; to; interval)
A price table with Date, Open, High, Low, Close, Adj Close and Volume. `interval` is `1d` (default), `1wk` or `1mo`. Leave enough empty cells below and to the right.

```
=YHISTORY("UNVR.JK";DATE(2025;1;1);DATE(2025;12;31);"1mo")
```

## 4. Calculations

- **Currency:** price and report currencies can differ. Convert before combining them. London prices are often in pence (GBp).
- **Market cap at period end:** close price × `OrdinarySharesNumber`. Check companies with stock splits, because past prices are split-adjusted while older share counts may not be.
- **Tobin's Q (approximation):** (market cap + `TotalLiabilitiesNetMinorityInterest`) / `TotalAssets`, all in one currency.
- **ROA:** `NetIncome` / `TotalAssets`.
- For research, check a sample against audited reports.

## 5. Troubleshooting

| Problem | What to do |
|---|---|
| `HTTP 429` | Too many requests. Wait and retry with fewer rows |
| `No data` | Yahoo has no value for that field, year or company |
| `#NAME?` | Save the script and reload the spreadsheet |
| Menu missing | Reload the spreadsheet |

Statement results are cached for 6 hours. After many formulas calculate, use **Paste special → Values only** to freeze them.

## 6. Field list

See [docs/FIELDS.md](docs/FIELDS.md).

## 7. License and credits

Released under the MIT License (see `LICENSE`). The statement field names come from the [yfinance](https://github.com/ranaroussi/yfinance) project (Apache License 2.0). Built with assistance from Claude (Anthropic). See [DISCLAIMER.md](DISCLAIMER.md). Users are responsible for following Yahoo's terms of service.
