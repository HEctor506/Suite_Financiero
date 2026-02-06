// =============================================================================
// CONFIGURACIÓN DEL CLIENTE SUPABASE - SINGLETON DEFINITIVO
// =============================================================================
// Este archivo configura el cliente Supabase con patrón singleton para evitar múltiples instancias

import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL 
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY 

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing Supabase environment variables")
}

// =============================================================================
// SINGLETON PATTERN - UNA SOLA INSTANCIA GLOBAL
// =============================================================================

let supabaseInstance: SupabaseClient | null = null

/**
 * Función singleton que garantiza una sola instancia de Supabase en toda la aplicación
 * Previene múltiples GoTrueClient instances y comportamiento indefinido
 */
function getSupabaseClient(): SupabaseClient {
  if (!supabaseInstance) {
    supabaseInstance = createSupabaseClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  }
  return supabaseInstance
}

export const supabase = getSupabaseClient()
export const createClient = getSupabaseClient // Alias para compatibilidad que retorna la misma instancia
export { getSupabaseClient }

// =============================================================================
// TIPOS DE DATOS PARA TYPESCRIPT
// =============================================================================

export type Database = {
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string
          name: string
          description: string | null
          industry: string | null
          country: string | null
          currency: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          industry?: string | null
          country?: string | null
          currency?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          industry?: string | null
          country?: string | null
          currency?: string
          created_at?: string
          updated_at?: string
        }
      }
      user_profiles: {
        Row: {
          id: string
          organization_id: string | null
          full_name: string | null
          email: string | null
          phone: string | null
          position: string | null
          department: string | null
          avatar_url: string | null
          locale: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          organization_id?: string | null
          full_name?: string | null
          email?: string | null
          phone?: string | null
          position?: string | null
          department?: string | null
          avatar_url?: string | null
          locale?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string | null
          full_name?: string | null
          email?: string | null
          phone?: string | null
          position?: string | null
          department?: string | null
          avatar_url?: string | null
          locale?: string
          created_at?: string
          updated_at?: string
        }
      }
            cash_flow_account_detail_by_month: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          month: number
          year: number
          scenario: string
          type: "ingreso" | "egreso"
          monto: number
          scenario_type: "real" | "esperado" | "proyectado"
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          month: number
          year: number
          scenario: string
          type: "ingreso" | "egreso"
          monto?: number
          scenario_type: "real" | "esperado" | "proyectado"
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          month?: number
          year?: number
          scenario?: string
          type?: "ingreso" | "egreso"
          monto?: number
          scenario_type?: "real" | "esperado" | "proyectado"
          created_at?: string
          updated_at?: string
        }
      }
    }
  }
}
