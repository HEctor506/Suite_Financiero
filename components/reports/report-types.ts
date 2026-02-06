export type KPI = {
  label: string
  value: string
  change?: number // variación en %
}

export type ExecTable = {
  title: string
  headers: string[]
  rows: (string | number)[][]
}

export type ExecChart = {
  title: string
  imageDataUrl: string // dataURL de imagen (ej. gráfico Recharts convertido a PNG)
}

export type ExecutiveReportData = {
  orgName: string
  period: { from: string; to: string } // ISO
  generatedAt: string // ISO
  preparedBy?: string
  highlights: string[]
  kpis: KPI[]
  tables?: ExecTable[]
  charts?: ExecChart[]
}
