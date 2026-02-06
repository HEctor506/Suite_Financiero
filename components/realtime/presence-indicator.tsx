"use client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Users, Circle } from "lucide-react"
import { useRealtimePresence } from "@/hooks/use-realtime"

interface PresenceIndicatorProps {
  organizationId?: string
  locale?: string
}

export default function PresenceIndicator({ organizationId, locale = "es" }: PresenceIndicatorProps) {
  const onlineUsers = useRealtimePresence(organizationId)

  if (onlineUsers.length === 0) {
    return null
  }

  return (
    <TooltipProvider>
      <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-slate-200 shadow-sm">
        <div className="flex items-center gap-1">
          <Circle className="h-2 w-2 fill-green-500 text-green-500" />
          <Users className="h-4 w-4 text-slate-600" />
        </div>
        <div className="flex -space-x-2">
          {onlineUsers.slice(0, 5).map((user: any, index) => (
            <Tooltip key={user.user_id || index}>
              <TooltipTrigger>
                <Avatar className="h-6 w-6 border-2 border-white">
                  <AvatarImage src={user.avatar_url || "/placeholder.svg"} alt={user.full_name} />
                  <AvatarFallback className="text-xs bg-[#00005b] text-white">
                    {user.full_name
                      ?.split(" ")
                      .map((n: string) => n[0])
                      .join("")
                      .slice(0, 2) || "U"}
                  </AvatarFallback>
                </Avatar>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-sm">
                  {user.full_name} - {locale === "es" ? "En línea" : "Online"}
                </p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
        {onlineUsers.length > 5 && (
          <Badge variant="secondary" className="text-xs">
            +{onlineUsers.length - 5}
          </Badge>
        )}
        <span className="text-xs text-slate-600">{locale === "es" ? "en línea" : "online"}</span>
      </div>
    </TooltipProvider>
  )
}
