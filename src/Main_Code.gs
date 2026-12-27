// Unofficial tool, not affiliated with Yahoo. See DISCLAIMER.md. MIT License.
// Core Yahoo Finance functions
const BASE_ = 'https://query1.finance.yahoo.com'
const AGEN_ = {'User-Agent': 'Mozilla/5.0'}

/**
 * Historical financial statement and valuation values.
 * @param {string} ticker e.g. "AAPL", "BBCA.JK", "HSBA.L"
 * @param {string|Array} field one field name or a header range
 * @param {string} period "Annual", "Quarterly" or "Trailing"
 * @param {number} year optional
 * @customfunction
 */
function YFINANCE(ticker, field, period, year) {
  if (!ticker || !field) return ''
  const p = String(period || 'Annual').trim().toLowerCase()
  if (!['annual', 'quarterly', 'trailing'].includes(p)) throw new Error('Invalid period')
  const alias = {revenue: 'totalrevenue', totalliabilities: 'totalliabilitiesnetminorityinterest',
    sharesoutstanding: 'ordinarysharesnumber', currency: 'totalassets'}
  const known = fieldRows_().map(r => r[1])
  const wanted = [].concat(field).flat().map(name => {
    const key = key_(name)
    return {name: known.find(k => k.toLowerCase() === (alias[key] || key)), currency: key === 'currency'}
  })
  const data = series_(clean_(ticker), [...new Set(wanted.map(w => w.name).filter(Boolean))], p)
  const values = wanted.map(w => {
    if (!w.name) return 'Unknown field'
    const x = (data[w.name] || []).filter(d => !year || d.asOfDate.startsWith(String(year))).pop()
    if (!x) return 'No data'
    return w.currency ? x.currencyCode : x.reportedValue.raw
  })
  return Array.isArray(field) ? [values] : values[0]
}

/**
 * Price on or before a date. Columns: open, high, low, close, adjclose, volume.
 * @customfunction
 */
function YPRICE(ticker, date, column) {
  if (!ticker) return ''
  const end = date ? new Date(date) : new Date()
  const rows = prices_(clean_(ticker), new Date(end.getTime() - 14 * 864e5), end, '1d').rows
  if (!rows.length) return 'No data'
  const value = rows[rows.length - 1][key_(column || 'close')]
  return value === undefined || value === null ? 'No data' : value
}

/**
 * Price table. Interval: "1d", "1wk" or "1mo".
 * @customfunction
 */
function YHISTORY(ticker, from, to, interval) {
  if (!ticker || !from) return ''
  const rows = prices_(clean_(ticker), new Date(from), to ? new Date(to) : new Date(), interval || '1d').rows
  if (!rows.length) return 'No data'
  return [['Date', 'Open', 'High', 'Low', 'Close', 'Adj Close', 'Volume']].concat(
    rows.map(x => [x.date, x.open, x.high, x.low, x.close, x.adjclose, x.volume]))
}

// {field: [items]} for many fields, 50 per request, cached for 6 hours
function series_(symbol, fields, period) {
  const cache = CacheService.getScriptCache()
  const out = {}
  const missing = []
  fields.forEach(f => {
    const hit = cache.get(symbol + '|' + period + f)
    if (hit) out[f] = JSON.parse(hit)
    else missing.push(f)
  })
  while (missing.length) {
    const chunk = missing.splice(0, 50)
    const result = fetchJson_(BASE_ + '/ws/fundamentals-timeseries/v1/finance/timeseries/'
      + encodeURIComponent(symbol) + '?type=' + chunk.map(f => period + f).join(',')
      + '&period1=1483228800&period2=' + Math.floor(Date.now() / 1000)).timeseries.result || []
    chunk.forEach(f => {
      const r = result.find(x => x.meta.type[0] === period + f)
      out[f] = ((r && r[period + f]) || []).filter(Boolean)
      cache.put(symbol + '|' + period + f, JSON.stringify(out[f]), 21600)
    })
  }
  return out
}

function prices_(symbol, from, to, interval) {
  const day = d => Utilities.formatDate(d, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd')
  const a = day(from)
  const b = day(to)
  const r = fetchJson_(BASE_ + '/v8/finance/chart/' + encodeURIComponent(symbol)
    + '?period1=' + Math.floor(from.getTime() / 1000 - 86400)
    + '&period2=' + Math.floor(to.getTime() / 1000 + 172800) + '&interval=' + interval).chart.result[0]
  const q = r.indicators.quote[0]
  const adj = r.indicators.adjclose ? r.indicators.adjclose[0].adjclose : q.close
  const rows = (r.timestamp || []).map((t, i) => ({
    date: new Date((t + r.meta.gmtoffset) * 1000).toISOString().slice(0, 10),
    open: q.open[i], high: q.high[i], low: q.low[i], close: q.close[i], adjclose: adj[i], volume: q.volume[i]
  })).filter(x => x.close !== null && x.close !== undefined && x.date >= a && x.date <= b)
  return {rows: rows, currency: r.meta.currency || ''}
}

// Built-in field list, no sheet tab needed
const FIELDS_ = {
  'Income Statement': 'TaxEffectOfUnusualItems TaxRateForCalcs NormalizedEBITDA NormalizedDilutedEPS NormalizedBasicEPS TotalUnusualItems TotalUnusualItemsExcludingGoodwill NetIncomeFromContinuingOperationNetMinorityInterest ReconciledDepreciation ReconciledCostOfRevenue EBITDA EBIT NetInterestIncome InterestExpense InterestIncome ContinuingAndDiscontinuedDilutedEPS ContinuingAndDiscontinuedBasicEPS NormalizedIncome NetIncomeFromContinuingAndDiscontinuedOperation TotalExpenses RentExpenseSupplemental ReportedNormalizedDilutedEPS ReportedNormalizedBasicEPS TotalOperatingIncomeAsReported DividendPerShare DilutedAverageShares BasicAverageShares DilutedEPS DilutedEPSOtherGainsLosses TaxLossCarryforwardDilutedEPS DilutedAccountingChange DilutedExtraordinary DilutedDiscontinuousOperations DilutedContinuousOperations BasicEPS BasicEPSOtherGainsLosses TaxLossCarryforwardBasicEPS BasicAccountingChange BasicExtraordinary BasicDiscontinuousOperations BasicContinuousOperations DilutedNIAvailtoComStockholders AverageDilutionEarnings NetIncomeCommonStockholders OtherunderPreferredStockDividend PreferredStockDividends NetIncome MinorityInterests NetIncomeIncludingNoncontrollingInterests NetIncomeFromTaxLossCarryforward NetIncomeExtraordinary NetIncomeDiscontinuousOperations NetIncomeContinuousOperations EarningsFromEquityInterestNetOfTax TaxProvision PretaxIncome OtherIncomeExpense OtherNonOperatingIncomeExpenses SpecialIncomeCharges GainOnSaleOfPPE GainOnSaleOfBusiness OtherSpecialCharges WriteOff ImpairmentOfCapitalAssets RestructuringAndMergernAcquisition SecuritiesAmortization EarningsFromEquityInterest GainOnSaleOfSecurity NetNonOperatingInterestIncomeExpense TotalOtherFinanceCost InterestExpenseNonOperating InterestIncomeNonOperating OperatingIncome OperatingExpense OtherOperatingExpenses OtherTaxes ProvisionForDoubtfulAccounts DepreciationAmortizationDepletionIncomeStatement DepletionIncomeStatement DepreciationAndAmortizationInIncomeStatement Amortization AmortizationOfIntangiblesIncomeStatement DepreciationIncomeStatement ResearchAndDevelopment SellingGeneralAndAdministration SellingAndMarketingExpense GeneralAndAdministrativeExpense OtherGandA InsuranceAndClaims RentAndLandingFees SalariesAndWages GrossProfit CostOfRevenue TotalRevenue ExciseTaxes OperatingRevenue LossAdjustmentExpense NetPolicyholderBenefitsAndClaims PolicyholderBenefitsGross PolicyholderBenefitsCeded OccupancyAndEquipment ProfessionalExpenseAndContractServicesExpense OtherNonInterestExpense',
  'Balance Sheet': 'TreasurySharesNumber PreferredSharesNumber OrdinarySharesNumber ShareIssued NetDebt TotalDebt TangibleBookValue InvestedCapital WorkingCapital NetTangibleAssets CapitalLeaseObligations CommonStockEquity PreferredStockEquity TotalCapitalization TotalEquityGrossMinorityInterest MinorityInterest StockholdersEquity OtherEquityInterest GainsLossesNotAffectingRetainedEarnings OtherEquityAdjustments FixedAssetsRevaluationReserve ForeignCurrencyTranslationAdjustments MinimumPensionLiabilities UnrealizedGainLoss TreasuryStock RetainedEarnings AdditionalPaidInCapital CapitalStock OtherCapitalStock CommonStock PreferredStock TotalPartnershipCapital GeneralPartnershipCapital LimitedPartnershipCapital TotalLiabilitiesNetMinorityInterest TotalNonCurrentLiabilitiesNetMinorityInterest OtherNonCurrentLiabilities LiabilitiesHeldforSaleNonCurrent RestrictedCommonStock PreferredSecuritiesOutsideStockEquity DerivativeProductLiabilities EmployeeBenefits NonCurrentPensionAndOtherPostretirementBenefitPlans NonCurrentAccruedExpenses DuetoRelatedPartiesNonCurrent TradeandOtherPayablesNonCurrent NonCurrentDeferredLiabilities NonCurrentDeferredRevenue NonCurrentDeferredTaxesLiabilities LongTermDebtAndCapitalLeaseObligation LongTermCapitalLeaseObligation LongTermDebt LongTermProvisions CurrentLiabilities OtherCurrentLiabilities CurrentDeferredLiabilities CurrentDeferredRevenue CurrentDeferredTaxesLiabilities CurrentDebtAndCapitalLeaseObligation CurrentCapitalLeaseObligation CurrentDebt OtherCurrentBorrowings LineOfCredit CommercialPaper CurrentNotesPayable PensionandOtherPostRetirementBenefitPlansCurrent CurrentProvisions PayablesAndAccruedExpenses CurrentAccruedExpenses InterestPayable Payables OtherPayable DuetoRelatedPartiesCurrent DividendsPayable TotalTaxPayable IncomeTaxPayable AccountsPayable TotalAssets TotalNonCurrentAssets OtherNonCurrentAssets DefinedPensionBenefit NonCurrentPrepaidAssets NonCurrentDeferredAssets NonCurrentDeferredTaxesAssets DuefromRelatedPartiesNonCurrent NonCurrentNoteReceivables NonCurrentAccountsReceivable FinancialAssets InvestmentsAndAdvances OtherInvestments InvestmentinFinancialAssets HeldToMaturitySecurities AvailableForSaleSecurities FinancialAssetsDesignatedasFairValueThroughProfitorLossTotal TradingSecurities LongTermEquityInvestment InvestmentsinJointVenturesatCost InvestmentsInOtherVenturesUnderEquityMethod InvestmentsinAssociatesatCost InvestmentsinSubsidiariesatCost InvestmentProperties GoodwillAndOtherIntangibleAssets OtherIntangibleAssets Goodwill NetPPE AccumulatedDepreciation GrossPPE Leases ConstructionInProgress OtherProperties MachineryFurnitureEquipment BuildingsAndImprovements LandAndImprovements Properties CurrentAssets OtherCurrentAssets HedgingAssetsCurrent AssetsHeldForSaleCurrent CurrentDeferredAssets CurrentDeferredTaxesAssets RestrictedCash PrepaidAssets Inventory InventoriesAdjustmentsAllowances OtherInventories FinishedGoods WorkInProcess RawMaterials Receivables ReceivablesAdjustmentsAllowances OtherReceivables DuefromRelatedPartiesCurrent TaxesReceivable AccruedInterestReceivable NotesReceivable LoansReceivable AccountsReceivable AllowanceForDoubtfulAccountsReceivable GrossAccountsReceivable CashCashEquivalentsAndShortTermInvestments OtherShortTermInvestments CashAndCashEquivalents CashEquivalents CashFinancial CashCashEquivalentsAndFederalFundsSold FixedMaturityInvestments EquityInvestments NetLoan DeferredAssets',
  'Cash Flow': 'ForeignSales DomesticSales AdjustedGeographySegmentData FreeCashFlow RepurchaseOfCapitalStock RepaymentOfDebt IssuanceOfDebt IssuanceOfCapitalStock CapitalExpenditure InterestPaidSupplementalData IncomeTaxPaidSupplementalData EndCashPosition OtherCashAdjustmentOutsideChangeinCash BeginningCashPosition EffectOfExchangeRateChanges ChangesInCash OtherCashAdjustmentInsideChangeinCash CashFlowFromDiscontinuedOperation FinancingCashFlow CashFromDiscontinuedFinancingActivities CashFlowFromContinuingFinancingActivities NetOtherFinancingCharges InterestPaidCFF ProceedsFromStockOptionExercised CashDividendsPaid PreferredStockDividendPaid CommonStockDividendPaid NetPreferredStockIssuance PreferredStockPayments PreferredStockIssuance NetCommonStockIssuance CommonStockPayments CommonStockIssuance NetIssuancePaymentsOfDebt NetShortTermDebtIssuance ShortTermDebtPayments ShortTermDebtIssuance NetLongTermDebtIssuance LongTermDebtPayments LongTermDebtIssuance InvestingCashFlow CashFromDiscontinuedInvestingActivities CashFlowFromContinuingInvestingActivities NetOtherInvestingChanges InterestReceivedCFI DividendsReceivedCFI NetInvestmentPurchaseAndSale SaleOfInvestment PurchaseOfInvestment NetInvestmentPropertiesPurchaseAndSale SaleOfInvestmentProperties PurchaseOfInvestmentProperties NetBusinessPurchaseAndSale SaleOfBusiness PurchaseOfBusiness NetIntangiblesPurchaseAndSale SaleOfIntangibles PurchaseOfIntangibles NetPPEPurchaseAndSale SaleOfPPE PurchaseOfPPE CapitalExpenditureReported OperatingCashFlow CashFromDiscontinuedOperatingActivities CashFlowFromContinuingOperatingActivities TaxesRefundPaid InterestReceivedCFO InterestPaidCFO DividendReceivedCFO DividendPaidCFO ChangeInWorkingCapital ChangeInOtherWorkingCapital ChangeInOtherCurrentLiabilities ChangeInOtherCurrentAssets ChangeInPayablesAndAccruedExpense ChangeInAccruedExpense ChangeInInterestPayable ChangeInPayable ChangeInDividendPayable ChangeInAccountPayable ChangeInTaxPayable ChangeInIncomeTaxPayable ChangeInPrepaidAssets ChangeInInventory ChangeInReceivables ChangesInAccountReceivables OtherNonCashItems ExcessTaxBenefitFromStockBasedCompensation StockBasedCompensation UnrealizedGainLossOnInvestmentSecurities ProvisionandWriteOffofAssets AssetImpairmentCharge AmortizationOfSecurities DeferredTax DeferredIncomeTax DepreciationAmortizationDepletion Depletion DepreciationAndAmortization AmortizationCashFlow AmortizationOfIntangibles Depreciation OperatingGainsLosses PensionAndEmployeeBenefitExpense EarningsLossesFromEquityInvestments GainLossOnInvestmentSecurities NetForeignCurrencyExchangeGainLoss GainLossOnSaleOfPPE GainLossOnSaleOfBusiness NetIncomeFromContinuingOperations CashFlowsfromusedinOperatingActivitiesDirect TaxesRefundPaidDirect InterestReceivedDirect InterestPaidDirect DividendsReceivedDirect DividendsPaidDirect ClassesofCashPayments OtherCashPaymentsfromOperatingActivities PaymentsonBehalfofEmployees PaymentstoSuppliersforGoodsandServices ClassesofCashReceiptsfromOperatingActivities OtherCashReceiptsfromOperatingActivities ReceiptsfromGovernmentGrants ReceiptsfromCustomers',
  'Valuation': 'MarketCap EnterpriseValue PeRatio ForwardPeRatio PegRatio PsRatio PbRatio EnterprisesValueRevenueRatio EnterprisesValueEBITDARatio'
}

function fieldRows_() {
  return Object.entries(FIELDS_).flatMap(([group, names]) => names.split(' ').map(name => [group, name]))
}

// Retries rate limits with growing pauses
function fetchJson_(url) {
  const options = {headers: AGEN_, muteHttpExceptions: true}
  let res = UrlFetchApp.fetch(url, options)
  const waits = [1000, 3000, 6000]
  while (res.getResponseCode() === 429 && waits.length) {
    Utilities.sleep(waits.shift())
    res = UrlFetchApp.fetch(url, options)
  }
  if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode())
  return JSON.parse(res.getContentText())
}

function key_(name) {
  return String(name).replace(/\s/g, '').toLowerCase()
}

function clean_(ticker) {
  return String(ticker).trim().toUpperCase()
}
