import * as XLSX from "xlsx"

export interface ExcelExportData {
  isDerived: any
  bsDerived: any
  ratios: any
  translations: any
  locale: string
}

export function exportExcel({ isDerived, bsDerived, ratios, translations, locale }: ExcelExportData) {
  try {
    const wb = XLSX.utils.book_new()

    // Income Statement data
    const isRows = [
      [translations[locale].item, translations[locale].value],
      [translations[locale].revenue, isDerived.revenue || 0],
      [translations[locale].returnsAllowances, isDerived.returnsAllowances || 0],
      [translations[locale].otherIncome, isDerived.otherIncome || 0],
      [translations[locale].cogs, isDerived.cogs || 0],
      [translations[locale].sellingExpenses, isDerived.sellingExpenses || 0],
      [translations[locale].adminGeneralExpenses, isDerived.adminGeneralExpenses || 0],
      [translations[locale].rAndD, isDerived.rAndD || 0],
      [translations[locale].depreciationAmortization, isDerived.depreciationAmortization || 0],
      [translations[locale].otherOperatingExpenses, isDerived.otherOperatingExpenses || 0],
      [translations[locale].capex, isDerived.capex || 0],
      [translations[locale].operatingIncome, isDerived.operatingIncome || 0],
      [translations[locale].interestExpense, isDerived.interestExpense || 0],
      [translations[locale].otherNonOperating, isDerived.otherNonOperating || 0],
      [translations[locale].ebt, isDerived.ebt || 0],
      [translations[locale].taxes, isDerived.taxes || 0],
      [translations[locale].netIncome, isDerived.netIncome || 0],
      ...isDerived.customLines.map((l: any) => [l.name, l.value || 0]),
    ]

    // Balance Sheet data
    const bsRows = [
      [translations[locale].account, translations[locale].value],
      [translations[locale].cash, bsDerived.cash || 0],
      [translations[locale].accountsReceivable, bsDerived.accountsReceivable || 0],
      [translations[locale].inventory, bsDerived.inventory || 0],
      [translations[locale].otherCurrentAssets, bsDerived.otherCurrentAssets || 0],
      [translations[locale].totalCurrentAssets, bsDerived.totalCurrentAssets || 0],
      [translations[locale].ppeNet, bsDerived.ppeNet || 0],
      [translations[locale].intangibleAssets, bsDerived.intangibleAssets || 0],
      [translations[locale].otherNonCurrentAssets, bsDerived.otherNonCurrentAssets || 0],
      [translations[locale].totalAssets, bsDerived.totalAssets || 0],
      [translations[locale].accountsPayable, bsDerived.accountsPayable || 0],
      [translations[locale].shortTermDebt, bsDerived.shortTermDebt || 0],
      [translations[locale].otherCurrentLiabilities, bsDerived.otherCurrentLiabilities || 0],
      [translations[locale].totalCurrentLiabilities, bsDerived.totalCurrentLiabilities || 0],
      [translations[locale].longTermDebt, bsDerived.longTermDebt || 0],
      [translations[locale].otherNonCurrentLiabilities, bsDerived.otherNonCurrentLiabilities || 0],
      [translations[locale].totalLiabilities, bsDerived.totalLiabilities || 0],
      [translations[locale].commonEquity, bsDerived.commonEquity || 0],
      [translations[locale].retainedEarnings, bsDerived.retainedEarnings || 0],
      [translations[locale].otherEquity, bsDerived.otherEquity || 0],
      [translations[locale].totalEquity, bsDerived.totalEquity || 0],
      ...bsDerived.customAssets.map((l: any) => [l.name, l.value || 0]),
      ...bsDerived.customLiabilities.map((l: any) => [l.name, l.value || 0]),
      ...bsDerived.customEquity.map((l: any) => [l.name, l.value || 0]),
    ]

    // Financial Ratios data
    const ratioRows = [
      [translations[locale].indicator, translations[locale].value],
      [translations[locale].currentRatio, (ratios.currentRatio || 0).toFixed(2)],
      [translations[locale].quickRatio, (ratios.quickRatio || 0).toFixed(2)],
      [translations[locale].cashRatio, (ratios.cashRatio || 0).toFixed(2)],
      [translations[locale].debtRatio, (ratios.debtRatio || 0).toFixed(2)],
      [translations[locale].debtToEquity, (ratios.debtToEquity || 0).toFixed(2)],
      [translations[locale].equityMultiplier, (ratios.equityMultiplier || 0).toFixed(2)],
      [translations[locale].grossMargin, ((ratios.grossMargin || 0) * 100).toFixed(2) + "%"],
      [translations[locale].operatingMargin, ((ratios.operatingMargin || 0) * 100).toFixed(2) + "%"],
      [translations[locale].netMargin, ((ratios.netMargin || 0) * 100).toFixed(2) + "%"],
      [translations[locale].roa, ((ratios.roa || 0) * 100).toFixed(2) + "%"],
      [translations[locale].roe, ((ratios.roe || 0) * 100).toFixed(2) + "%"],
      [translations[locale].assetTurnover, (ratios.assetTurnover || 0).toFixed(2)],
      [translations[locale].dupontROE, ((ratios.dupontROE || 0) * 100).toFixed(2) + "%"],
      [translations[locale].gaOverGrossProfit, ((ratios.gaOverGrossProfit || 0) * 100).toFixed(2) + "%"],
      [translations[locale].interestCoverage, (ratios.interestCoverage || 0).toFixed(2)],
      [
        translations[locale].depreciationOverGrossProfit,
        ((ratios.depreciationOverGrossProfit || 0) * 100).toFixed(2) + "%",
      ],
      [
        translations[locale].interestOverOperatingIncome,
        ((ratios.interestOverOperatingIncome || 0) * 100).toFixed(2) + "%",
      ],
      [translations[locale].netIncomeOverRevenue, ((ratios.netIncomeOverRevenue || 0) * 100).toFixed(2) + "%"],
      [translations[locale].debtOverEquity, (ratios.debtOverEquity || 0).toFixed(2)],
      [translations[locale].capexOverNetIncome, ((ratios.capexOverNetIncome || 0) * 100).toFixed(2) + "%"],
      [translations[locale].capexAmount, (ratios.capexAmount || 0).toFixed(2)],
      [translations[locale].opexAmount, (ratios.opexAmount || 0).toFixed(2)],
      [translations[locale].capexOverRevenue, ((ratios.capexOverRevenue || 0) * 100).toFixed(2) + "%"],
      [translations[locale].opexOverRevenue, ((ratios.opexOverRevenue || 0) * 100).toFixed(2) + "%"],
    ]

    // Create worksheets
    const wsIS = XLSX.utils.aoa_to_sheet(isRows)
    const wsBS = XLSX.utils.aoa_to_sheet(bsRows)
    const wsRT = XLSX.utils.aoa_to_sheet(ratioRows)

    // Set column widths for better readability
    wsIS["!cols"] = [{ width: 30 }, { width: 15 }]
    wsBS["!cols"] = [{ width: 30 }, { width: 15 }]
    wsRT["!cols"] = [{ width: 30 }, { width: 15 }]

    // Append sheets to workbook
    XLSX.utils.book_append_sheet(wb, wsIS, translations[locale].incomeStatement)
    XLSX.utils.book_append_sheet(wb, wsBS, translations[locale].balanceSheet)
    XLSX.utils.book_append_sheet(wb, wsRT, translations[locale].ratios)

    // Save the file
    XLSX.writeFile(wb, translations[locale].excelFileName)
    alert(translations[locale].exportSuccess || "Excel exportado exitosamente")
  } catch (error) {
    console.error("Error exporting Excel:", error)
    alert(translations[locale].exportError || "Error al exportar Excel")
  }
}
