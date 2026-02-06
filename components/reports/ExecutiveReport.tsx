"use client"
import React, { forwardRef } from "react"
import type { ExecutiveReportData } from "./report-types"

const ExecutiveReport = forwardRef<HTMLDivElement, { data: ExecutiveReportData }>(
  ({ data }, ref) => {
    const periodLabel = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium" })
      .formatRange(new Date(data.period.from), new Date(data.period.to))

    const genAt = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short" })
      .format(new Date(data.generatedAt))

    return (
      <div ref={ref} className="w-[210mm] min-h-[297mm] bg-white text-black p-8 mx-auto">
        {/* Estilos de impresión */}
        <style jsx global>{`
          @page { size: A4; margin: 12mm; }
          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .page-break { page-break-after: always; }
            .avoid-break { break-inside: avoid; }
          }
        `}</style>

        {/* Encabezado */}
        <header className="flex justify-between border-b pb-3">
          <div>
            <h1 className="text-2xl font-bold">Reporte Ejecutivo</h1>
            <p className="text-sm">{data.orgName}</p>
            <p className="text-xs text-gray-600">Período: {periodLabel}</p>
          </div>
          <div className="text-right text-xs text-gray-600">
            <p>Generado: {genAt}</p>
            {data.preparedBy && <p>Preparado por: {data.preparedBy}</p>}
          </div>
        </header>

        {/* KPIs */}
        {data.kpis?.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-semibold mb-2">Indicadores clave</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {data.kpis.map((kpi, i) => (
                <div key={i} className="border rounded p-3 avoid-break">
                  <p className="text-xs text-gray-600">{kpi.label}</p>
                  <p className="text-xl font-bold">{kpi.value}</p>
                  {typeof kpi.change === "number" && (
                    <p className={`text-xs ${kpi.change >= 0 ? "text-green-600" : "text-red-600"}`}>
                      {kpi.change >= 0 ? "▲" : "▼"} {Math.abs(kpi.change).toFixed(1)}%
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Highlights */}
        {data.highlights?.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-semibold mb-2">Resumen ejecutivo</h2>
            <ul className="list-disc pl-6 space-y-1">
              {data.highlights.map((h, i) => <li key={i} className="text-sm">{h}</li>)}
            </ul>
          </section>
        )}

        {/* Charts */}
        {data.charts?.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-semibold mb-2">Visualizaciones</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.charts.map((c, i) => (
                <figure key={i} className="border rounded p-3 avoid-break">
                  <figcaption className="text-sm font-medium mb-2">{c.title}</figcaption>
                  <img src={c.imageDataUrl} alt={c.title} className="w-full h-auto" />
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Tablas */}
        {data.tables?.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-semibold mb-2">Tablas</h2>
            {data.tables.map((t, idx) => (
              <div key={idx} className="border rounded p-3 avoid-break mb-4">
                <h3 className="text-sm font-medium mb-2">{t.title}</h3>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr>
                      {t.headers.map((h, i) => <th key={i} className="border px-2 py-1 text-left">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => <td key={cIdx} className="border px-2 py-1">{String(cell)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </section>
        )}

        {/* Pie */}
        <footer className="mt-8 pt-3 border-t text-[10px] text-gray-500">
          <p>Confidencial — Uso interno</p>
        </footer>
      </div>
    )
  }
)

ExecutiveReport.displayName = "ExecutiveReport"
export default ExecutiveReport
