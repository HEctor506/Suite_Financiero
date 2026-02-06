"use client"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase"
import { useAuth } from "@/context/AuthContext"

interface RealtimeSubscription {
  unsubscribe: () => void
}

// Hook para suscripciones en tiempo real a cambios de datos financieros
export function useRealtimeFinancialData(organizationId?: string) {
  const [isConnected, setIsConnected] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const supabase = createClient()

  useEffect(() => {
    if (!organizationId) return

    const subscription = supabase
      .channel(`financial-data-${organizationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "financial_statements",
          filter: `organization_id=eq.${organizationId}`,
        },
        (payload) => {
          console.log("[v0] Financial data changed:", payload)
          setLastUpdate(new Date())
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "cash_flow_projections",
          filter: `organization_id=eq.${organizationId}`,
        },
        (payload) => {
          console.log("[v0] Cash flow data changed:", payload)
          setLastUpdate(new Date())
        },
      )
      .subscribe((status) => {
        setIsConnected(status === "SUBSCRIBED")
      })

    return () => {
      subscription.unsubscribe()
    }
  }, [organizationId])

  return { isConnected, lastUpdate }
}

// Hook para actividad de usuarios en tiempo real
export function useRealtimeActivity(organizationId?: string) {
  const [activities, setActivities] = useState<any[]>([])
  const supabase = createClient()

  useEffect(() => {
    if (!organizationId) return

    const subscription = supabase
      .channel(`activity-${organizationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_activities",
          filter: `organization_id=eq.${organizationId}`,
        },
        (payload) => {
          setActivities((prev) => [payload.new, ...prev.slice(0, 9)]) // Keep last 10 activities
        },
      )
      .subscribe()

    return () => {
      subscription.unsubscribe()
    }
  }, [organizationId])

  return activities
}

// Hook para presencia de usuarios (quién está online)
export function useRealtimePresence(organizationId?: string) {
  const [onlineUsers, setOnlineUsers] = useState<any[]>([])
  const { user } = useAuth()
  const supabase = createClient()

  useEffect(() => {
    if (!organizationId || !user) return

    const channel = supabase.channel(`presence-${organizationId}`)

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState()
        const users = Object.values(state).flat()
        setOnlineUsers(users)
      })
      .on("presence", { event: "join" }, ({ newPresences }) => {
        console.log("[v0] User joined:", newPresences)
      })
      .on("presence", { event: "leave" }, ({ leftPresences }) => {
        console.log("[v0] User left:", leftPresences)
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            user_id: user.id,
            full_name: user.user_metadata?.full_name || user.email,
            online_at: new Date().toISOString(),
          })
        }
      })

    return () => {
      channel.unsubscribe()
    }
  }, [organizationId, user])

  return onlineUsers
}
