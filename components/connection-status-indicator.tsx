// =============================================================================
// INDICADOR DE ESTADO DE CONEXIÓN
// =============================================================================
// Componente que muestra el estado de conexión al usuario

"use client"
import { useConnectionStatus } from "@/utils/connection-manager"
import { AlertCircle, CheckCircle, WifiOff } from "lucide-react"

export function ConnectionStatusIndicator() {
  const { isOnline, isSupabaseConnected, circuitBreakerOpen, failureCount, forceReconnect } = useConnectionStatus()

  const getStatusInfo = () => {
    if (!isOnline) {
      return {
        icon: <WifiOff className="h-4 w-4" />,
        text: "Sin conexión a internet",
        color: "text-red-500",
        bgColor: "bg-red-50",
        borderColor: "border-red-200",
      }
    }

    if (circuitBreakerOpen) {
      return {
        icon: <AlertCircle className="h-4 w-4" />,
        text: "Conexión suspendida temporalmente",
        color: "text-orange-500",
        bgColor: "bg-orange-50",
        borderColor: "border-orange-200",
      }
    }

    if (!isSupabaseConnected) {
      return {
        icon: <AlertCircle className="h-4 w-4" />,
        text: `Problemas de conexión (${failureCount} fallos)`,
        color: "text-yellow-500",
        bgColor: "bg-yellow-50",
        borderColor: "border-yellow-200",
      }
    }

    return {
      icon: <CheckCircle className="h-4 w-4" />,
      text: "Conectado",
      color: "text-green-500",
      bgColor: "bg-green-50",
      borderColor: "border-green-200",
    }
  }

  const statusInfo = getStatusInfo()
  const isConnected = isOnline && isSupabaseConnected && !circuitBreakerOpen

  // Solo mostrar si hay problemas de conexión
  if (isConnected) {
    return null
  }

  return (
    <div
      className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-3 py-2 rounded-lg border ${statusInfo.bgColor} ${statusInfo.borderColor}`}
    >
      <div className={statusInfo.color}>{statusInfo.icon}</div>
      <span className={`text-sm font-medium ${statusInfo.color}`}>{statusInfo.text}</span>

      {!isConnected && (
        <button
          onClick={forceReconnect}
          className="ml-2 px-2 py-1 text-xs bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors"
        >
          Reintentar
        </button>
      )}
    </div>
  )
}
