// =============================================================================
// FUNCIONES UTILITARIAS PARA BASE DE DATOS
// =============================================================================
// Este archivo contiene funciones helper para operaciones comunes con Supabase
// Incluye CRUD operations y funciones de cálculo financiero

import { supabase } from "./supabase" // Asegúrate de usar 'supabase' y no 'sb'
import type { Database } from "./supabase"
import type { SupabaseClient } from "@supabase/supabase-js"

type RunOp = <T>(fn: () => Promise<T>, label?: string) => Promise<T>
type DbOptions = {
  run?: RunOp // pásame tu executeOperation si quieres
  circuitBreakerOpen?: boolean // estado actual del breaker
  client?: SupabaseClient<Database> // opcional: otro cliente si deseas
}

// Passthrough si no te pasan "run"
const passthrough: RunOp = async (fn) => fn()

// Tipos de datos para TypeScript (por si los usas en otros lados)
type Organization = Database["public"]["Tables"]["organizations"]["Row"]
type UserProfile = Database["public"]["Tables"]["user_profiles"]["Row"]
type FinancialStatement = Database["public"]["Tables"]["financial_statements"]["Row"]

// =============================================================================
// FUNCIONES DE ORGANIZACIÓN
// =============================================================================

/**
 * Obtiene la organización del usuario actual
 */
export async function getCurrentUserOrganization(userId: string): Promise<Organization | null> {
  try {
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("organization_id, organizations(*)")
      .eq("id", userId)
      .single()

    return (profile as any)?.organizations || null
  } catch (error) {
    console.error("Error fetching user organization:", error)
    return null
  }
}

/**
 * Crea una nueva organización
 */
export async function createOrganization(orgData: {
  name: string
  description?: string
  industry?: string
  country?: string
  currency?: string
}) {
  try {
    const { data, error } = await supabase // Cambia 'sb' por 'supabase'
      .from("organizations")
      .upsert(orgData, { onConflict: ["id"] }) // Se especifica que, en caso de conflicto, se utilizará la clave 'id' para gestionar el conflicto.
      .select()
      .single()

    if (error) throw error
    return { data, error: null }
  } catch (error) {
    console.error("Error creating organization:", error)
    return { data: null, error }
  }
}

// =============================================================================
// FUNCIONES DE ESTADOS FINANCIEROS
// =============================================================================

/**
 * Obtiene el estado financiero más reciente de una organización
 */
export async function getLatestFinancialStatement(
  organizationId: string,
  statementType: "income_statement" | "balance_sheet",
) {
  try {
    const { data, error } = await supabase // Cambia 'sb' por 'supabase'
      .from("financial_statements")
      .select(`
        *,
        ${statementType === "income_statement" ? "income_statements(*)" : "balance_sheets(*)"}
      `)
      .eq("organization_id", organizationId)
      .eq("statement_type", statementType)
      .order("period_year", { ascending: false })
      .order("period_month", { ascending: false, nullsFirst: true })
      .limit(1)
      .single()

    if (error) throw error
    return { data, error: null }
  } catch (error) {
    console.error("Error fetching financial statement:", error)
    return { data: null, error }
  }
}

/**
 * Guarda o actualiza un estado de resultados
 */
export async function saveIncomeStatement(
  organizationId: string,
  userId: string,
  year: number,
  month: number | null,
  incomeData: any,
) {
  try {
    // Primero crear o obtener el financial_statement
    const { data: statement, error: statementError } = await supabase // Cambia 'sb' por 'supabase'
      .from("financial_statements")
      .upsert({
        organization_id: organizationId,
        user_id: userId,
        period_year: year,
        period_month: month,
        statement_type: "income_statement",
      })
      .select()
      .single()

    if (statementError) throw statementError

    // Luego guardar los datos del income statement
    const { data, error } = await supabase // Cambia 'sb' por 'supabase'
      .from("income_statements")
      .upsert({
        financial_statement_id: (statement as any).id,
        ...incomeData,
      })
      .select()
      .single()

    if (error) throw error
    return { data, error: null }
  } catch (error) {
    console.error("Error saving income statement:", error)
    return { data: null, error }
  }
}

/**
 * Guarda o actualiza un balance general
 */
export async function saveBalanceSheet(
  organizationId: string,
  userId: string,
  year: number,
  month: number | null,
  balanceData: any,
) {
  try {
    // Primero crear o obtener el financial_statement
    const { data: statement, error: statementError } = await supabase // Cambia 'sb' por 'supabase'
      .from("financial_statements")
      .upsert({
        organization_id: organizationId,
        user_id: userId,
        period_year: year,
        period_month: month,
        statement_type: "balance_sheet",
      })
      .select()
      .single()

    if (statementError) throw statementError

    // Luego guardar los datos del balance sheet
    const { data, error } = await supabase // Cambia 'sb' por 'supabase'
      .from("balance_sheets")
      .upsert({
        financial_statement_id: (statement as any).id,
        ...balanceData,
      })
      .select()
      .single()

    if (error) throw error
    return { data, error: null }
  } catch (error) {
    console.error("Error saving balance sheet:", error)
    return { data: null, error }
  }
}

// =============================================================================
// FUNCIONES DE FLUJO DE CAJA (PROYECCIONES EN ESTRUCTURA cash_flow_*)
// =============================================================================

/**
 * Obtiene las proyecciones de flujo de caja para un período específico
 */
export async function getCashFlowProjections(
  organizationId: string,
  year: number,
  month: number,
  projectionType: "seguro" | "esperado" | "actual" | "actuals",
  opts?: DbOptions,
) {
  const run = opts?.run ?? passthrough
  const client = opts?.client ?? supabase // Cambia 'sb' por 'supabase'

  try {
    if (opts?.circuitBreakerOpen) {
      console.log("[v0] Skipping getCashFlowProjections: circuit breaker open")
      return { data: null, error: null }
    }

    return await run(async () => {
      const { data, error } = await client // Cambia 'sb' por 'supabase'
        .from("cash_flow_projections")
        .select(
          `*,
          cash_flow_accounts(
            *,
            cash_flow_account_details(*)
          )
        `,
        )
        .eq("organization_id", organizationId)
        .eq("period_year", year)
        .eq("period_month", month)
        .eq("projection_type", projectionType)
        .single()

      if (error && (error as any).code !== "PGRST116") throw error
      return { data, error: null }
    }, "getCashFlowProjections")
  } catch (error) {
    console.error("Error fetching cash flow projections:", error)
    return { data: null, error }
  }
}

/**
 * Guarda proyecciones de flujo de caja en cash_flow_projections/cash_flow_accounts/cash_flow_account_details
 * (Útil si quieres mantener esa estructura en paralelo)
 */
export async function saveCashFlowProjections(
  organizationId: string,
  userId: string,
  year: number,
  month: number,
  projectionType: "seguro" | "esperado" | "actual" | "actuals",
  cashFlowData: any,
  opts?: DbOptions,
) {
  const run = opts?.run ?? passthrough
  const client = opts?.client ?? supabase

  try {
    if (opts?.circuitBreakerOpen) {
      console.log("[v0] Skipping saveCashFlowProjections: circuit breaker open")
      return { data: null, error: null }
    }

    return await run(async () => {
      const { data: projection, error: projectionError } = await client
        .from("cash_flow_projections")
        .upsert({
          organization_id: organizationId,
          user_id: userId,
          period_year: year,
          period_month: month,
          projection_type: projectionType,
        })
        .select()
        .single()
      if (projectionError) throw projectionError

      for (const [category, accounts] of Object.entries(cashFlowData || {})) {
        for (const [accountName, accountData] of Object.entries(accounts as any)) {
          const { data: account, error: accountError } = await client
            .from("cash_flow_accounts")
            .upsert({
              cash_flow_projection_id: (projection as any).id,
              account_name: accountName,
              account_total: Number((accountData as any).total) || 0,
            })
            .select()
            .single()
          if (accountError) throw accountError

          // Limpia detalles viejos
          await client
            .from("cash_flow_account_details")
            .delete()
            .eq("cash_flow_account_id", (account as any).id)

          // Inserta nuevos detalles (si hay)
          const detailsSrc = (accountData as any).details as any[]
          if (Array.isArray(detailsSrc) && detailsSrc.length > 0) {
            const details = detailsSrc.map((detail: any) => ({
              cash_flow_account_id: (account as any).id,
              description: String(detail.description ?? ""),
              amount: Number(detail.amount) || 0,
            }))
            const { error: detailsError } = await client.from("cash_flow_account_details").insert(details)
            if (detailsError) throw detailsError
          }
        }
      }

      return { data: projection, error: null }
    }, "saveCashFlowProjections")
  } catch (error) {
    console.error("Error saving cash flow projections:", error)
    return { data: null, error }
  }
}

// =============================================================================
// FLUJO DE CAJA REAL (tabla: cash_flow_account_detail_by_month)
// =============================================================================

/**
 * Guarda los datos del flujo de caja REAL en cash_flow_account_detail_by_month (columna clave: monto)
 */
export async function saveCashFlowReal(
  organizationId: string,
  userId: string,
  year: number,
  month: number, // 1..12
  cashFlowData: any,
  client?: SupabaseClient<Database>, //  NUEVO parámetro opcional
) {
  const sb = client ?? supabase //  Usa el cliente pasado o el importado

  try {
    const toArrayWithName = (src: any) =>
      Array.isArray(src) ? src : Object.entries(src || {}).map(([name, acc]) => ({ name, ...(acc as any) }))

    const sumDetails = (acc: any) =>
      Array.isArray(acc?.details)
        ? acc.details.reduce((s: number, d: any) => s + Number(d?.amount ?? d?.monto ?? 0), 0)
        : 0

    const fromCategory = (arr: any[], type: "ingreso" | "egreso") =>
      arr.map((acc: any) => {
        const base = Number(acc?.monto ?? acc?.amount ?? acc?.total ?? 0) || 0
        const monto = base || sumDetails(acc)
        return {
          organization_id: organizationId,
          user_id: userId,
          month,
          year,
          scenario: String(acc?.name ?? acc?.scenario ?? "Sin nombre"),
          type,
          scenario_type: "real" as const,
          monto,
        }
      })

    const allCashFlowAccounts = [
      ...fromCategory(toArrayWithName(cashFlowData?.ingresos), "ingreso"),
      ...fromCategory(toArrayWithName(cashFlowData?.egresos), "egreso"),
    ]
    if (allCashFlowAccounts.length === 0) {
      console.warn("[v0] No hay datos de flujo de caja Real para guardar")
      return { data: null, error: null }
    }

    //  usa `sb` en vez de `supabase`
    const { error } = await sb.from("cash_flow_monthly_summary").upsert(allCashFlowAccounts, {
      onConflict: "organization_id,user_id,month,year,scenario,scenario_type,type",
    })

    if (error) throw error

    console.log(`[v0] Guardado flujo de caja Real (${allCashFlowAccounts.length} cuentas)`)
    return { data: allCashFlowAccounts, error: null }
  } catch (error) {
    console.error("[v0] Error guardando flujo de caja Real:", error)
    return { data: null, error }
  }
}

// =============================================================================
// (Opcional) FLUJO DE CAJA PROYECTADO en la MISMA tabla de "by_month" (si lo necesitas)
// =============================================================================

export async function saveCashFlowProyectado(
  organizationId: string,
  userId: string,
  year: number,
  month: number,
  cashFlowData: any,
  scenarioType: "esperado" | "proyectado", // mapeo: seguro -> proyectado, esperado -> esperado
  client?: SupabaseClient<Database>, //  1) nuevo parámetro
) {
  const sb = client ?? supabase //  2) usa el cliente inyectado o el singleton
  try {
    const toArrayWithName = (src: any) =>
      Array.isArray(src) ? src : Object.entries(src || {}).map(([name, acc]) => ({ name, ...(acc as any) }))

    const sumDetails = (acc: any) =>
      Array.isArray(acc?.details)
        ? acc.details.reduce((s: number, d: any) => s + Number(d?.amount ?? d?.monto ?? 0), 0)
        : 0

    const fromCategory = (arr: any[], type: "ingreso" | "egreso") =>
      arr.map((acc: any) => {
        const base = Number(acc?.total ?? acc?.monto ?? acc?.amount ?? 0) || 0
        const monto = base || sumDetails(acc)
        return {
          organization_id: organizationId,
          user_id: userId,
          month,
          year,
          scenario: String(acc?.name ?? acc?.scenario ?? "Sin nombre"),
          type,
          scenario_type: scenarioType,
          monto,
        }
      })

    const allCashFlowAccounts = [
      ...fromCategory(toArrayWithName(cashFlowData?.ingresos), "ingreso"),
      ...fromCategory(toArrayWithName(cashFlowData?.egresos), "egreso"),
    ]

    if (allCashFlowAccounts.length === 0) {
      console.warn(`[v0] No hay datos de flujo de caja ${scenarioType} para guardar`)
      return { data: null, error: null }
    }

    //  3) usa `sb` en lugar de `supabase`
    const { error } = await sb.from("cash_flow_monthly_summary").upsert(allCashFlowAccounts, {
      onConflict: "organization_id,user_id,month,year,scenario,scenario_type,type",
    })

    if (error) throw error

    console.log(`[v0] Guardado flujo de caja ${scenarioType} (${allCashFlowAccounts.length} cuentas)`)
    return { data: allCashFlowAccounts, error: null }
  } catch (error) {
    console.error(`[v0] Error guardando flujo de caja ${scenarioType}:`, error)
    return { data: null, error }
  }
}

// =============================================================================
// FLUJO DE CAJA PROYECTADO DETAIL (tabla: cash_flow_account_projection_detail)
// =============================================================================

/**
 * Guarda los datos del flujo de caja PROYECTADO en la tabla cash_flow_account_projection_detail
 * Usa scenarioType: "proyectado" para tu "seguro", y "esperado" para "esperado".
 */
export async function saveCashFlowProyectadoDetail(
  organizationId: string,
  userId: string,
  year: number,
  month: number,
  cashFlowData: any,
  scenarioType: "esperado" | "proyectado",
  client?: SupabaseClient<Database>,
) {
  const supabaseClient = client ?? supabase

  try {
    const toArrayWithName = (src: any) =>
      Array.isArray(src) ? src : Object.entries(src || {}).map(([name, acc]) => ({ name, ...(acc as any) }))
    const sumDetails = (acc: any) =>
      Array.isArray(acc?.details)
        ? acc.details.reduce((s: number, d: any) => s + Number(d?.amount ?? d?.monto ?? 0), 0)
        : 0

    const fromCategory = (arr: any[], type: "ingreso" | "egreso") =>
      arr.map((acc: any) => {
        const base = Number(acc?.total ?? acc?.monto ?? acc?.amount ?? 0) || 0
        const monto = base || sumDetails(acc)
        return {
          organization_id: organizationId,
          user_id: userId,
          month,
          year,
          scenario: String(acc?.name ?? acc?.scenario ?? "Sin nombre"),
          type,
          scenario_type: scenarioType,
          monto,
        }
      })

    const allProjectionDetails = [
      ...fromCategory(toArrayWithName(cashFlowData?.ingresos), "ingreso"),
      ...fromCategory(toArrayWithName(cashFlowData?.egresos), "egreso"),
    ]

    if (allProjectionDetails.length === 0) {
      console.warn(`[v0] No hay datos de flujo de caja proyectado ${scenarioType} para guardar`)
      return { data: null, error: null }
    }

    const { error } = await supabaseClient.from("cash_flow_account_projection_detail").upsert(allProjectionDetails, {
      onConflict: "organization_id,user_id,month,year,scenario,scenario_type,type",
    })

    if (error) throw error

    console.log(
      `[v0] Guardado flujo de caja proyectado ${scenarioType} en cash_flow_account_projection_detail (${allProjectionDetails.length} cuentas)`,
    )
    return { data: allProjectionDetails, error: null }
  } catch (error) {
    console.error(`[v0] Error guardando flujo de caja proyectado ${scenarioType}:`, error)
    return { data: null, error }
  }
}

// =============================================================================
// FUNCIONES DE PLANTILLAS / BANCOS
// =============================================================================

/**
 * Obtiene las plantillas de cuentas para una organización
 */
export async function getAccountTemplates(organizationId: string) {
  try {
    const { data, error } = await supabase
      .from("account_templates")
      .select("*")
      .eq("organization_id", organizationId)
      .order("category")
      .order("account_name")

    if (error) throw error
    return { data, error: null }
  } catch (error) {
    console.error("Error fetching account templates:", error)
    return { data: null, error }
  }
}

/**
 * Obtiene los bancos de una organización
 */
export async function getBanks(organizationId: string) {
  try {
    const { data, error } = await supabase.from("banks").select("*").eq("organization_id", organizationId).order("name")

    if (error) throw error
    return { data, error: null }
  } catch (error) {
    console.error("Error fetching banks:", error)
    return { data: null, error }
  }
}

/**
 * Actualiza un banco
 */
export async function updateBank(bankId: string, updates: { name?: string; balance?: number; color?: string }) {
  try {
    const { data, error } = await supabase.from("banks").update(updates).eq("id", bankId).select().single()

    if (error) throw error
    return { data, error: null }
  } catch (error) {
    console.error("Error updating bank:", error)
    return { data: null, error }
  }
}
