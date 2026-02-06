import type React from "react"
import { generatePDFTemplate, type TemplateData } from "./pdf-template"

type TranslationMap = Record<
  string,
  {
    exportPdfTitle: string
    dashboard: string
    keyCharts: string
    pdfFileName: string
    exportSuccess?: string
    exportError?: string
  }
>

export interface PDFExportOptions {
  dashboardRef: React.RefObject<HTMLDivElement>
  chartsRef: React.RefObject<HTMLDivElement>
  translations: TranslationMap
  locale: string
  templateData: TemplateData
}

function forceElementVisibility(element: HTMLElement): () => void {
  const originalStyles: Array<{ element: HTMLElement; property: string; value: string }> = []

  // Encontrar todos los elementos que podrían estar ocultos
  const hiddenElements = element.querySelectorAll('[style*="display: none"], [style*="visibility: hidden"], .hidden')

  hiddenElements.forEach((el) => {
    const htmlEl = el as HTMLElement
    const computedStyle = window.getComputedStyle(htmlEl)

    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") {
      originalStyles.push({ element: htmlEl, property: "display", value: htmlEl.style.display })
      originalStyles.push({ element: htmlEl, property: "visibility", value: htmlEl.style.visibility })

      htmlEl.style.display = "block"
      htmlEl.style.visibility = "visible"
    }
  })

  // También forzar visibilidad del elemento padre
  const parentStyles = {
    display: element.style.display,
    visibility: element.style.visibility,
    position: element.style.position,
    left: element.style.left,
    top: element.style.top,
  }

  element.style.display = "block"
  element.style.visibility = "visible"
  element.style.position = "static"
  element.style.left = "auto"
  element.style.top = "auto"

  // Función para restaurar estilos originales
  return () => {
    originalStyles.forEach(({ element, property, value }) => {
      if (value) {
        element.style.setProperty(property, value)
      } else {
        element.style.removeProperty(property)
      }
    })

    Object.entries(parentStyles).forEach(([property, value]) => {
      if (value) {
        element.style.setProperty(property, value)
      } else {
        element.style.removeProperty(property)
      }
    })
  }
}

export function createPrintHandler({ dashboardRef, chartsRef, translations, locale, templateData }: PDFExportOptions) {
  const t = translations[locale]

  return () => {
    try {
      console.log("PDF Export: Iniciando proceso de exportación...")

      const proceedWithExport = () => {
        try {
          console.log("PDF Export: Intentando abrir ventana de impresión...")

          // Verificar si los popups están bloqueados
          const printWindow = window.open("", "_blank", "width=800,height=600,scrollbars=yes,resizable=yes")

          if (!printWindow) {
            console.error("PDF Export: No se pudo abrir ventana de impresión (popup bloqueado)")
            const errorMsg = t?.exportError || "Error: Please allow popups for PDF export"
            alert(errorMsg)
            return
          }

          // Verificar que la ventana se abrió correctamente
          if (printWindow.closed) {
            console.error("PDF Export: Ventana de impresión se cerró inmediatamente")
            const errorMsg = t?.exportError || "Error: Print window was blocked"
            alert(errorMsg)
            return
          }

          const htmlContent = generatePDFTemplate(templateData)

          try {
            // Write content to the new window
            printWindow.document.write(htmlContent)
            printWindow.document.close()

            console.log("PDF Export: Contenido escrito en ventana de impresión")

            // Wait for content to load, then print
            const handleLoad = () => {
              setTimeout(() => {
                try {
                  console.log("PDF Export: Iniciando impresión...")
                  printWindow.print()

                  // Cerrar ventana después de un delay
                  setTimeout(() => {
                    if (!printWindow.closed) {
                      printWindow.close()
                    }
                  }, 2000)

                  console.log("PDF Export: Proceso completado exitosamente")

                  // Mostrar mensaje de éxito si está disponible
                  if (t?.exportSuccess) {
                    alert(t.exportSuccess)
                  }
                } catch (printError) {
                  console.error("PDF Export: Error durante impresión:", printError)
                  const errorMsg = t?.exportError || "Error during printing process"
                  alert(errorMsg)
                }
              }, 1000)
            }

            if (printWindow.document.readyState === "complete") {
              handleLoad()
            } else {
              printWindow.onload = handleLoad
            }
          } catch (writeError) {
            console.error("PDF Export: Error escribiendo contenido:", writeError)
            printWindow.close()
            const errorMsg = t?.exportError || "Error writing content to print window"
            alert(errorMsg)
          }
        } catch (frameError) {
          console.error("PDF Export: Error en requestAnimationFrame:", frameError)
          const errorMsg = t?.exportError || "Error preparing export"
          alert(errorMsg)
        }
      }

      // Start the export immediately with structured data
      proceedWithExport()
    } catch (mainError) {
      console.error("PDF Export: Error principal:", mainError)
      const errorMsg = t?.exportError || "Error generating PDF export"
      alert(errorMsg)
    }
  }
}

// Legacy function for backward compatibility
export async function exportPDF(options: PDFExportOptions) {
  console.warn("exportPDF is deprecated. Use createPrintHandler instead.")
  const printHandler = createPrintHandler(options)
  printHandler()
}
