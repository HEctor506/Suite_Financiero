"use client"
import React, { useRef } from "react"
import { useReactToPrint } from "react-to-print"
import ExecutiveReport from "./ExecutiveReport"
import type { ExecutiveReportData } from "./report-types"

export default function ExecutiveReportPrintButton({ data }: { data: ExecutiveReportData }) {
  const ref = useRef<HTMLDivElement>(null)

  const handlePrint = useReactToPrint({
    content: () => ref.current,
    documentTitle: `Reporte_Ejecutivo_${data.orgName}_${new Date(data.generatedAt).toISOString().slice(0,10)}`,
    removeAfterPrint: true,
  })

  return (
    <div>
      <button
        onClick={handlePrint}
        className="px-3 py-2 rounded-md border text-sm"
      >
        Exportar PDF
      </button>

      {/* Render oculto del reporte */}
      <div className="hidden print:block">
        <ExecutiveReport ref={ref} data={data} />
      </div>
    </div>
  )
}
