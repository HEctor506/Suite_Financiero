export interface TemplateData {
  incomeStatement: any
  balanceSheet: any
  ratios: any
  netSales: number
  grossProfit: number
  barData: Array<{ name: string; value: number }>
  pieExpenses: Array<{ name: string; value: number }>
  pieAssets: Array<{ name: string; value: number }>
  translations: any
  companyName?: string
  reportDate?: string
  currency?: string
}

export function generatePDFTemplate(data: TemplateData): string {
  const {
    incomeStatement: is,
    balanceSheet: bs,
    ratios,
    translations: t,
    companyName = "Empresa",
    reportDate = new Date().toLocaleDateString(),
    currency = "USD",
  } = data

  const formatCurrency = (n: number) =>
    isFinite(n) ? n.toLocaleString(undefined, { style: "currency", currency, maximumFractionDigits: 0 }) : "-"

  const formatPercent = (n: number) => (isFinite(n) ? (n * 100).toFixed(1) + "%" : "-")

  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Reporte Financiero - ${companyName}</title>
      <style>
        @page {
          margin: 15mm;
          size: A4;
        }
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
          font-size: 11px;
          line-height: 1.4;
          color: #171717;
          background: #fafafa;
        }
        
        .container {
          background: white;
          padding: 20px;
          border-radius: 8px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        
        .header {
          text-align: center;
          margin-bottom: 24px;
          padding-bottom: 16px;
          border-bottom: 2px solid #4F46E5;
        }
        
        .header h1 {
          font-size: 28px;
          font-weight: 700;
          color: #171717;
          margin-bottom: 6px;
          letter-spacing: -0.025em;
        }
        
        .header .subtitle {
          font-size: 14px;
          color: #737373;
          margin-bottom: 3px;
        }
        
        .section {
          margin-bottom: 20px;
          page-break-inside: avoid;
        }
        
        .section-title {
          font-size: 18px;
          font-weight: 600;
          color: #171717;
          margin-bottom: 12px;
          padding-bottom: 6px;
          border-bottom: 1px solid #e5e5e5;
        }
        
        .kpi-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 8px;
          margin-bottom: 16px;
        }
        
        .kpi-card {
          background: white;
          padding: 16px;
          border-radius: 8px;
          border: 1px solid #e5e5e5;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }
        
        .kpi-label {
          font-size: 10px;
          font-weight: 500;
          color: #737373;
          margin-bottom: 4px;
          text-transform: uppercase;
          letter-spacing: 0.025em;
        }
        
        .kpi-value {
          font-size: 20px;
          font-weight: 700;
          color: #171717;
          line-height: 1.2;
        }
        
        .financial-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 12px;
          background: white;
          border-radius: 8px;
          overflow: hidden;
          border: 1px solid #e5e5e5;
        }
        
        .financial-table th,
        .financial-table td {
          padding: 10px 12px;
          text-align: left;
          border-bottom: 1px solid #f5f5f5;
        }
        
        .financial-table th {
          background-color: #fafafa;
          font-weight: 600;
          color: #404040;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.025em;
        }
        
        .financial-table .number {
          text-align: right;
          font-family: ui-monospace, SFMono-Regular, 'SF Mono', Consolas, 'Liberation Mono', Menlo, monospace;
          font-weight: 500;
        }
        
        .financial-table .total-row {
          font-weight: 600;
          border-top: 2px solid #404040;
          background-color: #fafafa;
        }
        
        .dupont-section {
          background: linear-gradient(135deg, #fef7ff 0%, #f3e8ff 100%);
          padding: 20px;
          border-radius: 12px;
          border: 1px solid #e879f9;
          margin: 16px 0;
        }
        
        .dupont-formula {
          text-align: center;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 16px;
          color: #7c3aed;
        }
        
        .dupont-breakdown {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
        }
        
        .dupont-component {
          text-align: center;
          padding: 12px;
          background: white;
          border-radius: 8px;
          border: 1px solid #e879f9;
        }
        
        .dupont-component .label {
          font-size: 10px;
          color: #737373;
          margin-bottom: 4px;
          font-weight: 500;
        }
        
        .dupont-component .value {
          font-size: 18px;
          font-weight: 700;
          color: #7c3aed;
          margin-bottom: 2px;
        }
        
        .dupont-component .formula {
          font-size: 9px;
          color: #a3a3a3;
        }
        
        .dupont-result {
          text-align: center;
          margin-top: 16px;
          padding-top: 16px;
          border-top: 1px solid #e879f9;
        }
        
        .dupont-result .final-roe {
          color: #7c3aed;
          font-size: 16px;
          font-weight: 700;
        }
        
        .two-column {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        
        .balance-section h3 {
          font-size: 14px;
          font-weight: 600;
          color: #404040;
          margin-bottom: 8px;
          padding-bottom: 4px;
          border-bottom: 1px solid #e5e5e5;
        }
        
        .chart-placeholder {
          width: 100%;
          height: 160px;
          background: #fafafa;
          border: 2px dashed #d4d4d4;
          border-radius: 8px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: #737373;
          font-style: italic;
          margin: 12px 0;
          font-size: 12px;
        }
        
        .chart-placeholder .chart-title {
          font-weight: 600;
          margin-bottom: 4px;
          color: #404040;
        }
        
        .chart-placeholder .chart-data {
          font-size: 10px;
          color: #737373;
        }
        
        .additional-indicators {
          background: #f8fafc;
          border-radius: 8px;
          padding: 16px;
          border: 1px solid #e2e8f0;
        }
        
        .page-break {
          page-break-before: always;
        }
        
        .compact-spacing {
          margin-bottom: 12px;
        }
        
        .row-data {
          display: grid;
          grid-template-columns: 2fr 1fr;
          gap: 8px;
          padding: 6px 0;
          border-bottom: 1px solid #f5f5f5;
        }
        
        .row-data:last-child {
          border-bottom: none;
        }
        
        .row-label {
          font-size: 11px;
          color: #737373;
        }
        
        .row-value {
          font-size: 11px;
          font-weight: 500;
          text-align: right;
          font-family: ui-monospace, SFMono-Regular, monospace;
        }
        
        .chart-section {
          margin-bottom: 24px;
          background: white;
          padding: 16px;
          border-radius: 8px;
          border: 1px solid #e5e5e5;
        }
        
        .bar-chart {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        
        .bar-item {
          display: grid;
          grid-template-columns: 120px 1fr 80px;
          align-items: center;
          gap: 12px;
        }
        
        .bar-label {
          font-size: 11px;
          font-weight: 500;
          color: #404040;
        }
        
        .bar-container {
          height: 20px;
          background-color: #f5f5f5;
          border-radius: 10px;
          overflow: hidden;
          position: relative;
        }
        
        .bar-fill {
          height: 100%;
          border-radius: 10px;
          transition: width 0.3s ease;
        }
        
        .bar-value {
          font-size: 11px;
          font-weight: 600;
          text-align: right;
          color: #171717;
        }
        
        .expense-breakdown {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        
        .expense-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px;
          background: #fafafa;
          border-radius: 6px;
        }
        
        .expense-color {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        
        .expense-details {
          display: grid;
          grid-template-columns: 1fr auto auto;
          gap: 12px;
          align-items: center;
          width: 100%;
        }
        
        .expense-label {
          font-size: 11px;
          color: #404040;
          font-weight: 500;
        }
        
        .expense-value {
          font-size: 11px;
          font-weight: 600;
          color: #171717;
          font-family: ui-monospace, monospace;
        }
        
        .expense-percent {
          font-size: 10px;
          color: #737373;
          font-weight: 500;
        }
        
        .asset-composition {
          background: #fafafa;
          padding: 16px;
          border-radius: 8px;
        }
        
        .asset-summary {
          text-align: center;
          margin-bottom: 16px;
          padding-bottom: 12px;
          border-bottom: 1px solid #e5e5e5;
        }
        
        .asset-total {
          font-size: 16px;
          font-weight: 700;
          color: #171717;
        }
        
        .asset-breakdown {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        
        .asset-section {
          background: white;
          padding: 12px;
          border-radius: 6px;
          border: 1px solid #e5e5e5;
        }
        
        .asset-section-title {
          font-size: 12px;
          font-weight: 600;
          color: #4F46E5;
          margin-bottom: 8px;
          padding-bottom: 4px;
          border-bottom: 1px solid #e5e5e5;
        }
        
        .asset-items {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        
        .asset-item {
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          padding: 2px 0;
        }
        
        .asset-item span:first-child {
          color: #737373;
        }
        
        .asset-item span:last-child {
          font-weight: 500;
          color: #171717;
          font-family: ui-monospace, monospace;
        }
        
        @media print {
          body { 
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .no-print { display: none; }
          .container { 
            box-shadow: none;
            border: none;
          }
          .kpi-grid {
            grid-template-columns: repeat(3, 1fr);
            gap: 6px;
          }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <!-- Header -->
        <div class="header">
          <h1>${companyName}</h1>
          <div class="subtitle">Reporte Ejecutivo</div>
          <div class="subtitle">Fecha: ${reportDate}</div>
        </div>

        <!-- KPIs Principales -->
        <div class="section compact-spacing">
          <h2 class="section-title">Indicadores Clave de Rendimiento</h2>
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">ROE (Rentabilidad del Patrimonio)</div>
              <div class="kpi-value">${formatPercent(ratios.roe)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">ROA (Rentabilidad de Activos)</div>
              <div class="kpi-value">${formatPercent(ratios.roa)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Margen Neto</div>
              <div class="kpi-value">${formatPercent(ratios.netMargin)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Margen Operativo</div>
              <div class="kpi-value">${formatPercent(ratios.operatingMargin)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Rotación de Activos</div>
              <div class="kpi-value">${ratios.assetTurnover.toFixed(2)}×</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Multiplicador de Patrimonio</div>
              <div class="kpi-value">${ratios.equityMultiplier.toFixed(2)}×</div>
            </div>
          </div>
        </div>

        <!-- Análisis DuPont -->
        <div class="section compact-spacing">
          <h2 class="section-title">Análisis DuPont</h2>
          <div class="dupont-section">
            <div class="dupont-formula">
              ROE = Margen Neto × Rotación de Activos × Multiplicador de Patrimonio
            </div>
            <div class="dupont-breakdown">
              <div class="dupont-component">
                <div class="label">Margen Neto</div>
                <div class="value">${formatPercent(ratios.parts.netMargin)}</div>
                <div class="formula">Utilidad Neta / Ventas</div>
              </div>
              <div class="dupont-component">
                <div class="label">Rotación de Activos</div>
                <div class="value">${ratios.parts.assetTurnover.toFixed(2)}×</div>
                <div class="formula">Ventas / Activos</div>
              </div>
              <div class="dupont-component">
                <div class="label">Multiplicador de Patrimonio</div>
                <div class="value">${ratios.parts.equityMultiplier.toFixed(2)}×</div>
                <div class="formula">Activos / Patrimonio</div>
              </div>
            </div>
            <div class="dupont-result">
              <div class="final-roe">ROE Calculado: ${formatPercent(ratios.dupontROE)}</div>
            </div>
          </div>
        </div>

        <!-- Ratios de Liquidez y Endeudamiento -->
        <div class="section compact-spacing">
          <h2 class="section-title">Ratios de Liquidez y Endeudamiento</h2>
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Ratio Corriente</div>
              <div class="kpi-value">${ratios.currentRatio.toFixed(2)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Prueba Ácida</div>
              <div class="kpi-value">${ratios.quickRatio.toFixed(2)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Ratio de Efectivo</div>
              <div class="kpi-value">${ratios.cashRatio.toFixed(2)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Ratio de Endeudamiento</div>
              <div class="kpi-value">${formatPercent(ratios.debtRatio)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Deuda/Patrimonio</div>
              <div class="kpi-value">${ratios.debtToEquity.toFixed(2)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Cobertura de Intereses</div>
              <div class="kpi-value">${ratios.interestCoverage.toFixed(2)}×</div>
            </div>
          </div>
        </div>

        <!-- Estado de Resultados -->
        <div class="section page-break">
          <h2 class="section-title">Estado de Resultados</h2>
          <table class="financial-table">
            <thead>
              <tr>
                <th>Concepto</th>
                <th class="number">Monto (${currency})</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Ingresos por Ventas</td>
                <td class="number">${formatCurrency(is.revenue)}</td>
              </tr>
              <tr>
                <td>(-) Devoluciones y Descuentos</td>
                <td class="number">${formatCurrency(is.returnsAllowances)}</td>
              </tr>
              <tr>
                <td>(+) Otros Ingresos</td>
                <td class="number">${formatCurrency(is.otherIncome)}</td>
              </tr>
              <tr class="total-row">
                <td><strong>Ventas Netas</strong></td>
                <td class="number"><strong>${formatCurrency(data.netSales)}</strong></td>
              </tr>
              <tr>
                <td>(-) Costo de Ventas</td>
                <td class="number">${formatCurrency(is.cogs)}</td>
              </tr>
              <tr class="total-row">
                <td><strong>Utilidad Bruta</strong></td>
                <td class="number"><strong>${formatCurrency(data.grossProfit)}</strong></td>
              </tr>
              <tr>
                <td>(-) Gastos de Ventas</td>
                <td class="number">${formatCurrency(is.sellingExpenses)}</td>
              </tr>
              <tr>
                <td>(-) Gastos Administrativos</td>
                <td class="number">${formatCurrency(is.adminGeneralExpenses)}</td>
              </tr>
              <tr>
                <td>(-) I+D</td>
                <td class="number">${formatCurrency(is.rAndD)}</td>
              </tr>
              <tr>
                <td>(-) Depreciación y Amortización</td>
                <td class="number">${formatCurrency(is.depreciationAmortization)}</td>
              </tr>
              <tr>
                <td>(-) Otros Gastos Operativos</td>
                <td class="number">${formatCurrency(is.otherOperatingExpenses)}</td>
              </tr>
              <tr class="total-row">
                <td><strong>Utilidad Operativa</strong></td>
                <td class="number"><strong>${formatCurrency(is.operatingIncome)}</strong></td>
              </tr>
              <tr>
                <td>(-) Gastos Financieros</td>
                <td class="number">${formatCurrency(is.interestExpense)}</td>
              </tr>
              <tr>
                <td>(+/-) Otros Ingresos/Gastos</td>
                <td class="number">${formatCurrency(is.otherNonOperating)}</td>
              </tr>
              <tr class="total-row">
                <td><strong>Utilidad antes de Impuestos</strong></td>
                <td class="number"><strong>${formatCurrency(is.ebt)}</strong></td>
              </tr>
              <tr>
                <td>(-) Impuestos</td>
                <td class="number">${formatCurrency(is.taxes)}</td>
              </tr>
              <tr class="total-row">
                <td><strong>Utilidad Neta</strong></td>
                <td class="number"><strong>${formatCurrency(is.netIncome)}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Balance General -->
        <div class="section">
          <h2 class="section-title">Balance General</h2>
          <div class="two-column">
            <div class="balance-section">
              <h3>ACTIVOS</h3>
              <table class="financial-table">
                <tbody>
                  <tr>
                    <td>Efectivo y Equivalentes</td>
                    <td class="number">${formatCurrency(bs.cash)}</td>
                  </tr>
                  <tr>
                    <td>Cuentas por Cobrar</td>
                    <td class="number">${formatCurrency(bs.accountsReceivable)}</td>
                  </tr>
                  <tr>
                    <td>Inventarios</td>
                    <td class="number">${formatCurrency(bs.inventory)}</td>
                  </tr>
                  <tr>
                    <td>Otros Activos Corrientes</td>
                    <td class="number">${formatCurrency(bs.otherCurrentAssets)}</td>
                  </tr>
                  <tr class="total-row">
                    <td><strong>Total Activos Corrientes</strong></td>
                    <td class="number"><strong>${formatCurrency(bs.totalCurrentAssets)}</strong></td>
                  </tr>
                  <tr>
                    <td>Propiedad, Planta y Equipo</td>
                    <td class="number">${formatCurrency(bs.ppeNet)}</td>
                  </tr>
                  <tr>
                    <td>Activos Intangibles</td>
                    <td class="number">${formatCurrency(bs.intangibleAssets)}</td>
                  </tr>
                  <tr>
                    <td>Otros Activos No Corrientes</td>
                    <td class="number">${formatCurrency(bs.otherNonCurrentAssets)}</td>
                  </tr>
                  <tr class="total-row">
                    <td><strong>TOTAL ACTIVOS</strong></td>
                    <td class="number"><strong>${formatCurrency(bs.totalAssets)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <div class="balance-section">
              <h3>PASIVOS Y PATRIMONIO</h3>
              <table class="financial-table">
                <tbody>
                  <tr>
                    <td>Cuentas por Pagar</td>
                    <td class="number">${formatCurrency(bs.accountsPayable)}</td>
                  </tr>
                  <tr>
                    <td>Deuda a Corto Plazo</td>
                    <td class="number">${formatCurrency(bs.shortTermDebt)}</td>
                  </tr>
                  <tr>
                    <td>Otros Pasivos Corrientes</td>
                    <td class="number">${formatCurrency(bs.otherCurrentLiabilities)}</td>
                  </tr>
                  <tr class="total-row">
                    <td><strong>Total Pasivos Corrientes</strong></td>
                    <td class="number"><strong>${formatCurrency(bs.totalCurrentLiabilities)}</strong></td>
                  </tr>
                  <tr>
                    <td>Deuda a Largo Plazo</td>
                    <td class="number">${formatCurrency(bs.longTermDebt)}</td>
                  </tr>
                  <tr>
                    <td>Otros Pasivos No Corrientes</td>
                    <td class="number">${formatCurrency(bs.otherNonCurrentLiabilities)}</td>
                  </tr>
                  <tr class="total-row">
                    <td><strong>Total Pasivos</strong></td>
                    <td class="number"><strong>${formatCurrency(bs.totalLiabilities)}</strong></td>
                  </tr>
                  <tr>
                    <td>Capital Social</td>
                    <td class="number">${formatCurrency(bs.commonEquity)}</td>
                  </tr>
                  <tr>
                    <td>Utilidades Retenidas</td>
                    <td class="number">${formatCurrency(bs.retainedEarnings)}</td>
                  </tr>
                  <tr>
                    <td>Otro Patrimonio</td>
                    <td class="number">${formatCurrency(bs.otherEquity)}</td>
                  </tr>
                  <tr class="total-row">
                    <td><strong>Total Patrimonio</strong></td>
                    <td class="number"><strong>${formatCurrency(bs.totalEquity)}</strong></td>
                  </tr>
                  <tr class="total-row">
                    <td><strong>TOTAL PASIVOS + PATRIMONIO</strong></td>
                    <td class="number"><strong>${formatCurrency(bs.totalLiabilities + bs.totalEquity)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Indicadores Adicionales -->
        <div class="section">
          <h2 class="section-title">Indicadores Adicionales</h2>
          <div class="additional-indicators">
            <div class="kpi-grid">
              <div class="kpi-card">
                <div class="kpi-label">CapEx sobre Ingresos</div>
                <div class="kpi-value">${formatPercent(ratios.capexOverRevenue)}</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">OpEx sobre Ingresos</div>
                <div class="kpi-value">${formatPercent(ratios.opexOverRevenue)}</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">CapEx sobre Utilidad Neta</div>
                <div class="kpi-value">${formatPercent(ratios.capexOverNetIncome)}</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Depreciación sobre Utilidad Bruta</div>
                <div class="kpi-value">${formatPercent(ratios.depreciationOverGrossProfit)}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Gráficos Representativos -->
        <div class="section">
          <h2 class="section-title">Análisis Gráfico</h2>
          
          <!-- Gráfico de Barras - Ratios de Rentabilidad -->
          <div class="chart-section">
            <h3 style="font-size: 14px; margin-bottom: 12px; color: #404040;">Ratios de Rentabilidad</h3>
            <div class="bar-chart">
              <div class="bar-item">
                <div class="bar-label">ROE</div>
                <div class="bar-container">
                  <div class="bar-fill" style="width: ${Math.min(Math.abs(ratios.roe * 100), 100)}%; background-color: #4F46E5;"></div>
                </div>
                <div class="bar-value">${formatPercent(ratios.roe)}</div>
              </div>
              <div class="bar-item">
                <div class="bar-label">ROA</div>
                <div class="bar-container">
                  <div class="bar-fill" style="width: ${Math.min(Math.abs(ratios.roa * 100), 100)}%; background-color: #7C3AED;"></div>
                </div>
                <div class="bar-value">${formatPercent(ratios.roa)}</div>
              </div>
              <div class="bar-item">
                <div class="bar-label">Margen Neto</div>
                <div class="bar-container">
                  <div class="bar-fill" style="width: ${Math.min(Math.abs(ratios.netMargin * 100), 100)}%; background-color: #059669;"></div>
                </div>
                <div class="bar-value">${formatPercent(ratios.netMargin)}</div>
              </div>
              <div class="bar-item">
                <div class="bar-label">Margen Operativo</div>
                <div class="bar-container">
                  <div class="bar-fill" style="width: ${Math.min(Math.abs(ratios.operatingMargin * 100), 100)}%; background-color: #DC2626;"></div>
                </div>
                <div class="bar-value">${formatPercent(ratios.operatingMargin)}</div>
              </div>
            </div>
          </div>

          <!-- Distribución de Gastos -->
          <div class="chart-section">
            <h3 style="font-size: 14px; margin-bottom: 12px; color: #404040;">Distribución de Gastos</h3>
            <div class="expense-breakdown">
              <div class="expense-item">
                <div class="expense-color" style="background-color: #EF4444;"></div>
                <div class="expense-details">
                  <div class="expense-label">Costo de Ventas</div>
                  <div class="expense-value">${formatCurrency(is.cogs)}</div>
                  <div class="expense-percent">${formatPercent(is.cogs / data.netSales)}</div>
                </div>
              </div>
              <div class="expense-item">
                <div class="expense-color" style="background-color: #F59E0B;"></div>
                <div class="expense-details">
                  <div class="expense-label">Gastos de Ventas</div>
                  <div class="expense-value">${formatCurrency(is.sellingExpenses)}</div>
                  <div class="expense-percent">${formatPercent(is.sellingExpenses / data.netSales)}</div>
                </div>
              </div>
              <div class="expense-item">
                <div class="expense-color" style="background-color: #8B5CF6;"></div>
                <div class="expense-details">
                  <div class="expense-label">Gastos Administrativos</div>
                  <div class="expense-value">${formatCurrency(is.adminGeneralExpenses)}</div>
                  <div class="expense-percent">${formatPercent(is.adminGeneralExpenses / data.netSales)}</div>
                </div>
              </div>
              <div class="expense-item">
                <div class="expense-color" style="background-color: #06B6D4;"></div>
                <div class="expense-details">
                  <div class="expense-label">Gastos Financieros</div>
                  <div class="expense-value">${formatCurrency(is.interestExpense)}</div>
                  <div class="expense-percent">${formatPercent(is.interestExpense / data.netSales)}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Composición de Activos -->
          <div class="chart-section">
            <h3 style="font-size: 14px; margin-bottom: 12px; color: #404040;">Composición de Activos</h3>
            <div class="asset-composition">
              <div class="asset-summary">
                <div class="asset-total">Total de Activos: ${formatCurrency(bs.totalAssets)}</div>
              </div>
              <div class="asset-breakdown">
                <div class="asset-section">
                  <div class="asset-section-title">Activos Corrientes (${formatPercent(bs.totalCurrentAssets / bs.totalAssets)})</div>
                  <div class="asset-items">
                    <div class="asset-item">
                      <span>Efectivo:</span>
                      <span>${formatCurrency(bs.cash)}</span>
                    </div>
                    <div class="asset-item">
                      <span>Cuentas por Cobrar:</span>
                      <span>${formatCurrency(bs.accountsReceivable)}</span>
                    </div>
                    <div class="asset-item">
                      <span>Inventarios:</span>
                      <span>${formatCurrency(bs.inventory)}</span>
                    </div>
                  </div>
                </div>
                <div class="asset-section">
                  <div class="asset-section-title">Activos No Corrientes (${formatPercent((bs.totalAssets - bs.totalCurrentAssets) / bs.totalAssets)})</div>
                  <div class="asset-items">
                    <div class="asset-item">
                      <span>PP&E:</span>
                      <span>${formatCurrency(bs.ppeNet)}</span>
                    </div>
                    <div class="asset-item">
                      <span>Intangibles:</span>
                      <span>${formatCurrency(bs.intangibleAssets)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </body>
    </html>
  `
}
