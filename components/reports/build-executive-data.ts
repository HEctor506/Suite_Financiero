import type { ExecutiveReportData, KPI } from "./report-types"

export async function buildExecutiveReportData(): Promise<ExecutiveReportData> {
  // Aquí deberías consultar Supabase para traer datos reales.
  // Esto es solo un ejemplo placeholder.

  const kpis: KPI[] = [
    { label: "Ventas", value: "$120k", change: 5.4 },
    { label: "Margen", value: "24%", change: -1.2 },
    { label: "Órdenes", value: "78", change: 2.0 },
    { label: "Clientes activos", value: "45", change: 3.3 },
  ]

  const highlights = [
    "Ventas crecieron 5% respecto al período anterior.",
    "El margen cayó ligeramente por costos de transporte.",
    "Se sumaron 3 clientes activos nuevos.",
  ]

  const tables = [
    {
      title: "Top 5 Clientes por Ventas",
      headers: ["Cliente", "Monto"],
      rows: [
        ["Cliente A", "$22k"],
        ["Cliente B", "$16k"],
        ["Cliente C", "$14k"],
        ["Cliente D", "$12k"],
        ["Cliente E", "$9k"],
      ],
    },
  ]

  return {
    orgName: "Grupo Inducom",
    period: { from: "2025-08-01", to: "2025-08-28" },
    generatedAt: new Date().toISOString(),
    preparedBy: "Marketing Inducom",
    kpis,
    highlights,
    tables,
    charts: [],
  }
}
