"use client"

import { useState, useEffect, type ReactNode } from "react"
import { AlertCircle, Wifi, WifiOff, RefreshCw } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import ErrorBoundary from "./error-boundary"

interface FallbackWrapperProps {
  children: ReactNode
  fallbackComponent?: ReactNode
  enableNetworkDetection?: boolean
  enableErrorRecovery?: boolean
}

export { FallbackWrapper }
export default function FallbackWrapper({
  children,
  fallbackComponent,
  enableNetworkDetection = true,
  enableErrorRecovery = true,
}: FallbackWrapperProps) {
  const [isOnline, setIsOnline] = useState(true)
  const [networkError, setNetworkError] = useState<string | null>(null)
  const [lastOnlineTime, setLastOnlineTime] = useState<Date | null>(null)
  const [showSuccessAlert, setShowSuccessAlert] = useState(false)

  useEffect(() => {
    if (showSuccessAlert) {
      const timeout = setTimeout(() => {
        setShowSuccessAlert(false)
      }, 3000)
      
      return () => clearTimeout(timeout)
    }
  }, [showSuccessAlert])

  useEffect(() => {
    if (!enableNetworkDetection) return

    const handleOnline = () => {
      console.log("[v0] Network connection restored")
      setIsOnline(true)
      setNetworkError(null)
      setLastOnlineTime(new Date())
      setShowSuccessAlert(true)
    }

    const handleOffline = () => {
      console.log("[v0] Network connection lost")
      setIsOnline(false)
      setNetworkError("Conexión a internet perdida")
      setLastOnlineTime(new Date())
      setShowSuccessAlert(false)
    }

    // Initial state
    setIsOnline(navigator.onLine)

    // Event listeners
    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    // Periodic connectivity check
    const connectivityCheck = setInterval(() => {
      if (!navigator.onLine && isOnline) {
        handleOffline()
      } else if (navigator.onLine && !isOnline) {
        handleOnline()
      }
    }, 5000)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
      clearInterval(connectivityCheck)
    }
  }, [isOnline, enableNetworkDetection])

  const handleRetryConnection = () => {
    // Force a connectivity check
    if (navigator.onLine) {
      setIsOnline(true)
      setNetworkError(null)
    } else {
      setNetworkError("Aún sin conexión a internet")
    }
  }

  const NetworkStatus = () => {
    if (!enableNetworkDetection) return null

    // Mostrar alert de desconexión
    if (!isOnline) {
      return (
        <Alert className="border-orange-200 bg-orange-50 mb-4">
          <WifiOff className="h-4 w-4 text-orange-600" />
          <AlertDescription className="text-orange-800 flex items-center justify-between">
            <span>
              Sin conexión a internet. Trabajando en modo offline.
              {lastOnlineTime && (
                <span className="block text-sm mt-1">Última conexión: {lastOnlineTime.toLocaleTimeString()}</span>
              )}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRetryConnection}
              className="ml-2 border-orange-300 hover:bg-orange-100 bg-transparent"
            >
              <RefreshCw className="w-3 h-3 mr-1" />
              Reintentar
            </Button>
          </AlertDescription>
        </Alert>
      )
    }

    // Mostrar alert de conexión exitosa solo por 3 segundos
    if (showSuccessAlert && isOnline) {
      return (
        <Alert className="border-green-200 bg-green-50 mb-4">
          <Wifi className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Conectado a internet. Todas las funciones disponibles.
          </AlertDescription>
        </Alert>
      )
    }

    return null
  }

  const ErrorFallback = ({ error, retry }: { error: Error; retry: () => void }) => (
    <div className="p-6 text-center">
      <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
      <h3 className="text-lg font-semibold text-red-800 mb-2">Error en el componente</h3>
      <p className="text-red-600 mb-4">{error.message || "Ha ocurrido un error inesperado"}</p>
      <Button onClick={retry} className="bg-[#00005b] hover:bg-[#00005b]/90">
        <RefreshCw className="w-4 h-4 mr-2" />
        Reintentar
      </Button>
    </div>
  )

  if (enableErrorRecovery) {
    return (
      <ErrorBoundary
        fallback={fallbackComponent}
        onError={(error, errorInfo) => {
          console.error("[v0] FallbackWrapper caught error:", error, errorInfo)
        }}
      >
        <NetworkStatus />
        {children}
      </ErrorBoundary>
    )
  }

  return (
    <>
      <NetworkStatus />
      {children}
    </>
  )
}
