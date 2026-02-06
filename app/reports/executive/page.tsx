import { buildExecutiveReportData } from "@/components/reports/build-executive-data"
import ExecutiveReportPrintButton from "@/components/reports/ExecutiveReportPrintButton"

export default async function ExecutiveReportPage() {
  const data = await buildExecutiveReportData()

  return (
    <section className="p-6">
      <h1 className="text-2xl font-bold mb-4">Reporte Ejecutivo</h1>
      <p className="text-gray-600 mb-6">
        Genera aquí el Reporte Ejecutivo en PDF para tu organización.
      </p>
      <ExecutiveReportPrintButton data={data} />
    </section>
  )
}
