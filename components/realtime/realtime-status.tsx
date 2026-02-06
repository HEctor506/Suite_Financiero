"use client"
import { Badge } from "@/components/ui/badge"
import { Wifi, WifiOff, Clock } from "lucide-react"
import { useRealtimeFinancialData } from "@/hooks/use-realtime"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"

interface RealtimeStatusProps {
  organizationId?: string
  locale?: string
}

export default function RealtimeStatus({ organizationId, locale = "es" }: RealtimeStatusProps) {
  const { isConnected, lastUpdate } = useRealtimeFinancialData(organizationId)

  return (
    <div className="flex items-center gap-2">
      <Badge
        variant={isConnected ? "default" : "secondary"}
        className={`flex items-center gap-1 ${
          isConnected ? "bg-green-100 text-green-800 border-green-200" : "bg-red-100 text-red-800 border-red-200"
        }`}
      >
        {isConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
        {locale === "es" ? (isConnected ? "Conectado" : "Desconectado") : isConnected ? "Connected" : "Disconnected"}
      </Badge>
      {lastUpdate && (
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <Clock className="h-3 w-3" />
          <span>
            {locale === "es" ? "Última actualización: " : "Last update: "}
            {formatDistanceToNow(lastUpdate, {
              addSuffix: true,
              locale: locale === "es" ? es : undefined,
            })}
          </span>
        </div>
      )}
    </div>
  )
}
