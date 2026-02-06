// =============================================================================
// PROVEEDOR DE CONTEXTO DE AUTENTICACIÓN (SOLO LECTURA DE user_profiles)
// - No escribe en la DB al cargar (evita RLS)
// - Lee por id (coincide con tu tabla actual: id = auth.uid())
// - No usa columnas que no tienes (sin user_id, sin locale)
// =============================================================================

"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import type { User, Session } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"

//!CAMBIO  -  HECTOR 
//TODO Agregue el campo avatar_url en el tipo UserProfile para manejar la URL del avatar del usuario.
export type UserProfile = {
  id: string
  email: string | null
  full_name?: string | null
  position?: string | null
  organization_id?: string | null
  phone?: string | null
  department?: string | null
  avatar_url?: string | null
}

export type AuthContextType = {
  user: User | null
  session: Session | null
  userProfile: UserProfile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: any }>
  signUp: (email: string, password: string, userData?: any) => Promise<{ error: any }>
  signOut: () => Promise<void>
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error: any }>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  // Carga de perfil: SOLO LECTURA por id; si no hay fila, creamos perfil EFÍMERO en memoria.
  const loadUserProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("user_profiles")
        .select("id, email, full_name, position, organization_id, phone, department")
        .eq("id", userId)
        .maybeSingle()

      const metaFullName = user?.user_metadata?.full_name ?? null

      const metaPosition =
        user?.user_metadata?.position ?? user?.user_metadata?.cargo ?? user?.user_metadata?.job_title ?? null

      const metaOrganizationId = user?.user_metadata?.organization_id ?? null

      const metaPhone = user?.user_metadata?.phone ?? null

      const metaDepartment = user?.user_metadata?.department ?? null

      if (error) {
        console.error("[v0] Error loading user profile:", error)
        setUserProfile(null)
        return
      }

      if (data) {
        setUserProfile({
          id: data.id,
          email: data.email ?? user?.email ?? null,
          full_name: data.full_name ?? metaFullName,
          position: data.position ?? metaPosition,
          organization_id: data.organization_id ?? metaOrganizationId,
          phone: data.phone ?? metaPhone,
          department: data.department ?? metaDepartment,
        })
      } else {
        // Perfil efímero (NO escribe en DB)
        setUserProfile({
          id: userId,
          email: user?.email ?? null,
          full_name: metaFullName,
          position: metaPosition,
          organization_id: metaOrganizationId,
          phone: metaPhone,
          department: metaDepartment,
        })
      }
    } catch (e) {
      console.error("[v0] Exception loading user profile:", e)
      setUserProfile(null)
    }
  }

  const refreshProfile = async () => {
    if (user) await loadUserProfile(user.id)
  }

  useEffect(() => {
    // Sesión inicial
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session ?? null)
      setUser(session?.user ?? null)
      if (session?.user) await loadUserProfile(session.user.id)
      setLoading(false)
    })

    // Suscripción a cambios de auth
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session ?? null)
      setUser(session?.user ?? null)
      if (session?.user) await loadUserProfile(session.user.id)
      else setUserProfile(null)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])


  // ==== Auth API ====
  const signIn = async (email: string, password: string) => {
    // CAMBIO: Se eliminó el "Mock sign in" y los IDs manuales. 
    // Ahora usa la autenticación real de Supabase.
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) return { error }

    // Al loguearse los useEffects superiores se encargarán de llamar a loadUserProfile(userId)
    return { error: null }
  }

  const signUp = async (email: string, password: string, userData?: any) => {
    // Ahora usa el registro real para generar UIDs legítimos en Supabase.
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: userData?.full_name || "Usuario Nuevo",
          position: userData?.position || "Analista Financiero",
          organization_id: userData?.organization_id || null, // Se quita el ID de mock
          phone: userData?.phone || null,
          department: userData?.department || null,
          
        }
      }
    })

    if (error) return { error }

    return { error: null }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setUserProfile(null)
  }

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return { error: "No user logged in" }

    // Solo columnas reales de la tabla (evita romper RLS/esquema)
    const dbUpdates: Record<string, any> = {}
    if ("full_name" in updates) dbUpdates.full_name = updates.full_name ?? null
    if ("position" in updates) dbUpdates.position = updates.position ?? null
    if ("organization_id" in updates) dbUpdates.organization_id = updates.organization_id ?? null
    if ("phone" in updates) dbUpdates.phone = updates.phone ?? null
    if ("department" in updates) dbUpdates.department = updates.department ?? null

    // 1) UPSERT en la tabla user_profiles (si no existe, la crea)
    let dbError: any = null
    if (Object.keys(dbUpdates).length) {
      const { error } = await supabase
        .from("user_profiles")
        .upsert({ id: user.id, email: user.email, ...dbUpdates }, { onConflict: "id" })
      dbError = error || null
    }

    // 2) Reflejar en auth.user_metadata como respaldo
    const metadataUpdates: Record<string, any> = {}
    if ("full_name" in updates) metadataUpdates.full_name = updates.full_name ?? null
    if ("position" in updates) {
      const v = updates.position ?? null
      metadataUpdates.position = v
      metadataUpdates.cargo = v
      metadataUpdates.job_title = v
    }
    if ("organization_id" in updates) {
      const v = updates.organization_id ?? null
      metadataUpdates.organization_id = v
    }
    if ("phone" in updates) {
      const v = updates.phone ?? null
      metadataUpdates.phone = v
    }
    if ("department" in updates) {
      const v = updates.department ?? null
      metadataUpdates.department = v
    }

    let mdError: any = null
    if (Object.keys(metadataUpdates).length) {
      const { error } = await supabase.auth.updateUser({ data: metadataUpdates })
      mdError = error || null

      const { data } = await supabase.auth.getUser()
      setUser(data?.user ?? null)
    }

    // 3) Optimista en memoria
    setUserProfile((prev) => (prev ? { ...prev, ...dbUpdates } : prev))

    // 4) Refresca desde DB
    if (!dbError) {
      refreshProfile()
    }

    return { error: dbError || mdError }
  }

  const value: AuthContextType = {
    user,
    session,
    userProfile,
    loading,
    signIn,
    signUp,
    signOut,
    updateProfile,
    refreshProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider")
  return ctx
}
