// src/lib/supabase-server.ts
// =============================================================================
// SUPABASE CLIENT (SERVER) - para Server Components y Route Handlers
// - Usa las mismas variables públicas (ANON) para SSR
// - Maneja cookies con @supabase/ssr
// =============================================================================

import { createServerClient, type CookieOptions } from "@supabase/ssr"
import { cookies } from "next/headers"
import type { Database } from "./supabase"

export function createServerSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL 

  // Soporte de fallback por si todavía usas la key “publishable”
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY   
    

  if (!url || !anon) {
    throw new Error(
      "[supabase-server.ts] Faltan variables de entorno: NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY"
    )
  }

  const cookieStore = cookies()

  return createServerClient<Database>(url, anon, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value
      },
      set(name: string, value: string, options: CookieOptions) {
        cookieStore.set(name, value, options)
      },
      remove(name: string, options: CookieOptions) {
        cookieStore.set(name, "", { ...options, maxAge: 0 })
      },
    },
  })
}
