import { createClient } from "@/lib/supabase"

interface ActivityLog {
  user_id: string
  organization_id: string
  activity_type: "financial_update" | "cash_flow_update" | "user_login" | "settings_update"
  description: string
  metadata?: Record<string, any>
}

export async function logUserActivity(activity: ActivityLog) {
  const supabase = createClient()

  try {
    // Get user profile for name
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("full_name")
      .eq("id", activity.user_id)
      .single()

    const { error } = await supabase.from("user_activities").insert({
      user_id: activity.user_id,
      organization_id: activity.organization_id,
      activity_type: activity.activity_type,
      description: activity.description,
      user_name: profile?.full_name || "Usuario",
      metadata: activity.metadata,
      created_at: new Date().toISOString(),
    })

    if (error) {
      console.error("Error logging activity:", error)
    }
  } catch (error) {
    console.error("Error logging user activity:", error)
  }
}

// Funciones de conveniencia para diferentes tipos de actividades
export const ActivityLogger = {
  financialUpdate: (userId: string, organizationId: string, description: string, metadata?: any) =>
    logUserActivity({
      user_id: userId,
      organization_id: organizationId,
      activity_type: "financial_update",
      description,
      metadata,
    }),

  cashFlowUpdate: (userId: string, organizationId: string, description: string, metadata?: any) =>
    logUserActivity({
      user_id: userId,
      organization_id: organizationId,
      activity_type: "cash_flow_update",
      description,
      metadata,
    }),

  userLogin: (userId: string, organizationId: string) =>
    logUserActivity({
      user_id: userId,
      organization_id: organizationId,
      activity_type: "user_login",
      description: "Usuario se conectó al sistema",
    }),

  settingsUpdate: (userId: string, organizationId: string, description: string, metadata?: any) =>
    logUserActivity({
      user_id: userId,
      organization_id: organizationId,
      activity_type: "settings_update",
      description,
      metadata,
    }),
}
