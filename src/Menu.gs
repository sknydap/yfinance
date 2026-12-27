// Unofficial tool, not affiliated with Yahoo. See DISCLAIMER.md. MIT License.
// Sidebar back end
const LIMITED_ = 'Rate limited, retry'

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Financial Data').addItem('Open panel', 'showPanel').addToUi()
}

function showPanel() {
  SpreadsheetApp.getUi().showSidebar(
    HtmlService.createHtmlOutputFromFile('Sidebar').setTitle(' '))
}

function getFields() {
  return fieldRows_()
}

// Search within one market. The second query adds the suffix, so local listings are not crowded out
function searchCompanies(query, market) {
  if (!market) throw new Error('Choose a market first')
  const queries = market === 'US' ? [query] : [query, query.split('.')[0] + market]
  const found = {}
  queries.forEach(text => {
    const quotes = fetchJson_('https://query2.finance.yahoo.com/v1/finance/search?q='
      + encodeURIComponent(text) + '&quotesCount=25&newsCount=0').quotes || []
    quotes.filter(q => q.quoteType === 'EQUITY' && inMarket_(q.symbol, market)).forEach(q => {
      found[q.symbol] = {symbol: q.symbol, name: q.longname || q.shortname || '',
        exchange: q.exchDisp || q.exchange || ''}
    })
  })
  return Object.values(found)
}

function inMarket_(symbol, market) {
  return market === 'US' ? symbol.indexOf('.') < 0 : symbol.endsWith(market)
}

function getSelectedTickers() {
  return SpreadsheetApp.getActiveRange().getValues().flat().map(clean_)
    .filter(v => v !== 'TICKER' && /^([A-Z]{1,6}(-[A-Z]+)?|[A-Z0-9-]+\.[A-Z]{1,3})$/.test(v))
}

function createResultSheet(req) {
  const zone = SpreadsheetApp.getActive().getSpreadsheetTimeZone()
  const name = 'Results ' + Utilities.formatDate(new Date(), zone, 'MMdd-HHmmss')
  const head = ['Ticker', 'Year', 'Period end', 'Report currency', 'Status']
    .concat(req.price ? ['Close price', 'Price currency'] : [], req.fields)
  const sheet = SpreadsheetApp.getActive().insertSheet(name)
  sheet.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold')
  sheet.setFrozenRows(1)
  return name
}

// Works for about 20 seconds, then returns where to continue
function processBatch(req, start) {
  const began = Date.now()
  const sheet = SpreadsheetApp.getActive().getSheetByName(req.sheet)
  if (!sheet) throw new Error('Result sheet not found')
  const last = sheet.getLastRow()
  if (last > 1 && sheet.getRange(last, 5).getValue() === LIMITED_) sheet.deleteRow(last)
  const width = sheet.getLastColumn()
  const stub = (ticker, status) => [ticker, '', '', '', status].concat(Array(width - 5).fill(''))
  let i = start
  let limited = false
  while (i < req.tickers.length && !limited && Date.now() - began < 20000) {
    let rows
    try {
      rows = fetchRows_(req.tickers[i], req)
    } catch (e) {
      limited = /HTTP 429|too many times/i.test(e.message)
      rows = [stub(req.tickers[i], limited ? LIMITED_ : 'Error: ' + e.message)]
    }
    const first = sheet.getLastRow() + 1
    const extra = first + rows.length - 1 - sheet.getMaxRows()
    if (extra > 0) sheet.insertRowsAfter(sheet.getMaxRows(), extra)
    sheet.getRange(first, 1, rows.length, width).setValues(rows)
    if (!limited) i++
  }
  return {next: i, limited: limited}
}

function fetchRows_(ticker, req) {
  const data = series_(clean_(ticker), req.fields, req.period)
  const dates = {}
  Object.values(data).forEach(list => list.forEach(x => {
    const year = Number(x.asOfDate.slice(0, 4))
    if (year >= req.from && year <= req.to) dates[x.asOfDate] = dates[x.asOfDate] || x.currencyCode || ''
  }))

  let prices = null
  const sorted = Object.keys(dates).sort()
  if (req.price && sorted.length) {
    try {
      prices = prices_(clean_(ticker), new Date(Date.parse(sorted[0]) - 14 * 864e5),
        new Date(sorted[sorted.length - 1]), '1d')
    } catch (e) {
      if (/HTTP 429|too many times/i.test(e.message)) throw e
    }
  }

  const rows = sorted.map(date => {
    const values = req.fields.map(f => {
      const x = (data[f] || []).find(d => d.asOfDate === date)
      return x && x.reportedValue ? x.reportedValue.raw : ''
    })
    const hit = prices && prices.rows.filter(p => p.date <= date).pop()
    const problems = []
    if (values.includes('')) problems.push('Financials missing')
    if (req.price && !hit) problems.push('Price missing')
    const extra = req.price ? [hit ? hit.close : '', hit ? prices.currency : ''] : []
    return [ticker, Number(date.slice(0, 4)), date, dates[date], problems.join(', ') || 'Complete']
      .concat(extra, values)
  })
  if (rows.length) return rows
  return [[ticker, '', '', '', 'Financials missing']
    .concat(req.price ? ['', ''] : [], req.fields.map(() => ''))]
}

// Formula table at the selected cell
function insertFormulas(req) {
  if (req.tickers.length > 50) throw new Error('Formulas are limited to 50 companies. Use Financials.')
  const cell = SpreadsheetApp.getActiveRange().getCell(1, 1)
  const sheet = cell.getSheet()
  const row = cell.getRow()
  const col = cell.getColumn()
  if (!sheet.getRange(row, col, req.tickers.length + 1, req.fields.length + 1).isBlank()) {
    throw new Error('The target area is not empty. Select an empty cell.')
  }
  const letter = c => sheet.getRange(1, c).getA1Notation().replace(/\d+/g, '')
  const header = '$' + letter(col + 1) + '$' + row + ':$' + letter(col + req.fields.length) + '$' + row
  sheet.getRange(row, col, 1, req.fields.length + 1).setValues([['Ticker'].concat(req.fields)])
  req.tickers.forEach((t, n) => {
    const r = row + n + 1
    sheet.getRange(r, col).setValue(t)
    sheet.getRange(r, col + 1).setFormula('=YFINANCE($' + letter(col) + r + ',' + header
      + ',"' + req.period + '",' + Number(req.to) + ')')
  })
}
