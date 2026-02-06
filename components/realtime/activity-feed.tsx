"use client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, User, FileText, TrendingUp, Clock } from "lucide-react"
import { useRealtimeActivity } from "@/hooks/use-realtime"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"

interface ActivityFeedProps {
  organizationId?: string
  locale?: string
}

export default function ActivityFeed({ organizationId, locale = "es" }: ActivityFeedProps) {
  const activities = useRealtimeActivity(organizationId)

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "financial_update":
        return <FileText className="h-4 w-4 text-blue-600" />
      case "cash_flow_update":
        return <TrendingUp className="h-4 w-4 text-green-600" />
      case "user_login":
        return <User className="h-4 w-4 text-purple-600" />
      default:
        return <Activity className="h-4 w-4 text-gray-600" />
    }
  }

  const getActivityMessage = (activity: any) => {
    const messages = {
      es: {
        financial_update: "actualizó los estados financieros",
        cash_flow_update: "modificó las proyecciones de flujo de caja",
        user_login: "se conectó al sistema",
        default: "realizó una acción",
      },
      en: {
        financial_update: "updated financial statements",
        cash_flow_update: "modified cash flow projections",
        user_login: "logged into the system",
        default: "performed an action",
      },
    }

    const localeMessages = messages[locale as keyof typeof messages] || messages.es
    return localeMessages[activity.activity_type as keyof typeof localeMessages] || localeMessages.default
  }

  if (activities.length === 0) {
    return (
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-[#00005b] flex items-center gap-2">
            <Activity className="h-4 w-4" />
            {locale === "es" ? "Actividad Reciente" : "Recent Activity"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500 text-center py-4">
            {locale === "es" ? "No hay actividad reciente" : "No recent activity"}
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-[#00005b] flex items-center gap-2">
          <Activity className="h-4 w-4" />
          {locale === "es" ? "Actividad en Tiempo Real" : "Real-time Activity"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {activities.map((activity, index) => (
          <div key={index} className="flex items-start gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors">
            <div className="flex-shrink-0 mt-0.5">{getActivityIcon(activity.activity_type)}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-slate-900">
                <span className="font-medium">{activity.user_name}</span>{" "}
                <span className="text-slate-600">{getActivityMessage(activity)}</span>
              </p>
              <div className="flex items-center gap-2 mt-1">
                <Clock className="h-3 w-3 text-slate-400" />
                <span className="text-xs text-slate-500">
                  {formatDistanceToNow(new Date(activity.created_at), {
                    addSuffix: true,
                    locale: locale === "es" ? es : undefined,
                  })}
                </span>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
