// =============================================================================
// HOOK PARA OPERACIONES ROBUSTAS CON SUPABASE (con reintentos “inteligentes”)
// =============================================================================

"use client"

import { useState, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import { useConnectionStatus } from "@/utils/connection-manager"

type ExecOptions = {
  operationName?: string
  maxAttempts?: number        // reintentos máximos (incluye el primer intento) - default 3
  baseDelayMs?: number        // backoff base - default 300ms
  jitter?: boolean            // jitter en backoff - default true
  shouldRetry?: (err: any) => boolean
}

// --------- Detección de errores (transitorios vs. NO reintentables) ----------
const TRANSIENT_SUBSTRINGS = [
  "ETIMEDOUT",
  "ECONNRESET",
  "Failed to fetch",
  "NetworkError",
  "fetch failed",
  "timeout",
  "504",
  "503",
  "502",
  "Service Unavailable",
]

const NON_RETRYABLE_SUBSTRINGS = [
  "row-level security",
  "violates row-level security policy",
  "permission denied for table",
  "json object requested, multiple (or no) rows returned",
  "duplicate key value violates unique constraint",
  "violates foreign key constraint",
  "invalid input syntax",
  "column",
  "does not exist",
  "null value in column",
]

const isTransient = (err: any) => {
  const msg = `${err?.message ?? ""} ${err?.error?.message ?? ""}`.toLowerCase()
  return TRANSIENT_SUBSTRINGS.some((s) => msg.includes(s.toLowerCase()))
}

const isNonRetryable = (err: any) => {
  const msg = `${err?.message ?? ""} ${err?.error?.message ?? ""}`.toLowerCase()
  return NON_RETRYABLE_SUBSTRINGS.some((s) => msg.includes(s.toLowerCase()))
}

const defaultShouldRetry = (err: any) => {
  if (isNonRetryable(err)) return false
  return isTransient(err)
}

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))

export function useRobustSupabase() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const connectionStatus = useConnectionStatus()

  const executeOperation = useCallback(
    async <T,>(op: () => Promise<T>, options?: ExecOptions): Promise<T | null> => {
      const {
        operationName = "database operation",
        maxAttempts = 3,
        baseDelayMs = 300,
        jitter = true,
        shouldRetry = defaultShouldRetry,
      } = options || {}

      setLoading(true)
      setError(null)

      let attempt = 0
      let lastErr: any = null

      while (attempt < maxAttempts) {
        try {
          const result = await op()
          return result
        } catch (err: any) {
          lastErr = err
          const retry = shouldRetry(err)
          const remaining = maxAttempts - (attempt + 1)

          if (!retry || remaining <= 0) {
            const msg = err?.message || err?.error?.message || "Error desconocido"
            console.error(`[v0] ${operationName} failed (non-retryable or exhausted):`, err)
            setError(msg)
            break
          }

          const delay = Math.min(3000, baseDelayMs * Math.pow(2, attempt))
          const wait = jitter ? Math.round(delay * (0.75 + Math.random() * 0.5)) : delay
          console.warn(
            `[v0] ${operationName} failed (attempt ${attempt + 1}/${maxAttempts}), retrying in ${wait}ms…`,
            err,
          )
          await sleep(wait)
        } finally {
          attempt += 1
        }
      }

      return null
    },
    [],
  )

  // -------------------- Helpers de alto nivel --------------------

  /** Consulta arbitraria. Pásame una función que devuelva una promesa Supabase */
  const robustQuery = useCallback(
    async <T,>(table: string, queryFn: () => Promise<T>, operationName?: string) => {
      return executeOperation(queryFn, { operationName: operationName || `Query ${table}` })
    },
    [executeOperation],
  )

  /** Insert que devuelve filas (añade .select() por conveniencia) */
  const robustInsert = useCallback(
    async <T extends Record<string, any>,>(table: string, data: T | T[], operationName?: string) => {
      return executeOperation(
        async () => {
          const { data: res, error } = await supabase.from(table).insert(data).select()
          if (error) throw error
          return res
        },
        { operationName: operationName || `Insert into ${table}` },
      )
    },
    [executeOperation],
  )

  /** Update con condición (añade .select() por conveniencia) */
  const robustUpdate = useCallback(
    async <T extends Record<string, any>,>(
      table: string,
      data: Partial<T>,
      condition: Record<string, any>,
      operationName?: string,
    ) => {
      return executeOperation(
        async () => {
          const { data: res, error } = await supabase.from(table).update(data).match(condition).select()
          if (error) throw error
          return res
        },
        { operationName: operationName || `Update ${table}` },
      )
    },
    [executeOperation],
  )

  /** Upsert con opciones (onConflict, ignoreDuplicates) + .select() */
  const robustUpsert = useCallback(
    async <T extends Record<string, any>,>(
      table: string,
      data: T | T[],
      options?: { onConflict?: string; ignoreDuplicates?: boolean } | string,
      operationName?: string,
    ) => {
      const finalOpName = (typeof options === "string" ? options : operationName) || `Upsert ${table}`
      const upsertOpts = typeof options === "object" ? options : undefined

      return executeOperation(
        async () => {
          const { data: res, error } = await supabase.from(table).upsert(data, upsertOpts).select()
          if (error) throw error
          return res
        },
        { operationName: finalOpName },
      )
    },
    [executeOperation],
  )

  /**
   * Lectura segura 0/1 fila.
   * Ejemplo de uso:
   *   robustSelectMaybeSingle("user_profiles", () =>
   *     supabase.from("user_profiles").select("*").eq("id", user.id).maybeSingle()
   *   )
   */
  const robustSelectMaybeSingle = useCallback(
    async <T,>(table: string, queryFn: () => Promise<{ data: T | null; error: any }>, operationName?: string) => {
      return executeOperation(
        async () => {
          const { data, error } = await queryFn()
          if (error) throw error
          return data as T | null
        },
        { operationName: operationName || `Select maybeSingle from ${table}` },
      )
    },
    [executeOperation],
  )

  return {
    loading,
    error,
    connectionStatus,
    executeOperation,
    robustQuery,
    robustInsert,
    robustUpdate,
    robustUpsert,
    robustSelectMaybeSingle,
    clearError: () => setError(null),
  }
}
