"use client"

import type React from "react"
import { useReactToPrint } from "react-to-print"

interface PrintButtonProps {
  targetRef: React.RefObject<HTMLDivElement>
  title?: string
  buttonText?: string
  className?: string
}

export function PrintButton({
  targetRef,
  title = "reporte-dashboard",
  buttonText = "Exportar PDF",
  className = "",
}: PrintButtonProps) {
  const handlePrint = useReactToPrint({
    content: () => targetRef.current,
    documentTitle: title,
    removeAfterPrint: true,
    pageStyle: `
      @page { 
        size: A4 portrait; 
        margin: 12mm; 
      }
      @media print {
        body { 
          -webkit-print-color-adjust: exact; 
          print-color-adjust: exact; 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        .no-print { 
          display: none !important; 
        }
        .block, .card, .chart, .financial-section { 
          break-inside: avoid; 
          page-break-inside: avoid; 
          margin-bottom: 8px;
        }
        .page-break { 
          page-break-after: always; 
        }
        .print-title {
          font-size: 24px;
          font-weight: bold;
          text-align: center;
          margin-bottom: 20px;
          color: #000 !important;
        }
        .print-section {
          margin-bottom: 16px;
        }
        .print-section h3 {
          font-size: 18px;
          font-weight: 600;
          margin-bottom: 12px;
          color: #000 !important;
          border-bottom: 1px solid #ccc;
          padding-bottom: 4px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 12px;
        }
        th, td {
          border: 1px solid #ddd;
          padding: 8px;
          text-align: left;
          font-size: 12px;
        }
        th {
          background-color: #f5f5f5 !important;
          font-weight: 600;
        }
        .recharts-wrapper {
          break-inside: avoid;
        }
      }
    `,
  })

  return (
    <button
      onClick={handlePrint}
      className={`px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors ${className}`}
    >
      {buttonText}
    </button>
  )
}
