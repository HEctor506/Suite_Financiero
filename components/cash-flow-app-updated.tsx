// @ts-nocheck

"use client"

import type React from "react"

import { useMemo, useRef, useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import {
  Plus,
  Info,
  Banknote,
  Calendar,
  Receipt,
  TrendingUp,
  Trash2,
  Edit3,
  Eye,
  Save,
  AlertCircle,
  Upload,
  X,
  Loader2,
  CheckCircle,
  Wifi,
  WifiOff,
  Building2,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Download,
} from "lucide-react"
import * as XLSX from "xlsx"

import { Chrome } from "@uiw/react-color"
import { createClient } from "@/lib/supabase"
import { useAuth } from "@/context/AuthContext"
import { ActivityLogger } from "@/utils/realtime-logger"

import { useRobustSupabase } from "@/hooks/use-robust-supabase"
import { validateOrganizationId, sanitizeUUIDForDatabase, logUUIDValidation } from "@/utils/uuid-validation"

// -------------------------------------------
// Helpers & Types
// -------------------------------------------

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
]

const CURRENCY = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2 })}`

const COLORS = {
  seguro: "#00005b",
  esperado: "#4338ca", // Keep the key as esperado for backward compatibility but will display as Total
  real: "#059669",
  bancos: ["#00005b", "#1e40af", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd", "#dbeafe"], // Added for pie chart colors
}

const prevMonth = (y: number, m: number) => {
  if (m === 0) return { y: y - 1, m: 11 }
  return { y, m: m - 1 }
}

interface AccountDetail {
  id: string
  description: string
  amount: number
}

interface AccountData {
  [accountName: string]: {
    total: number
    details: AccountDetail[]
  }
}

interface CategoryData {
  ingresos: AccountData
  egresos: AccountData
}

interface MonthlyData {
  [key: string]: CategoryData // key format: "YYYY-MM"
}

interface CashFlowProjection {
  id?: string
  organization_id: string
  period_year: number
  period_month: number
  projection_type: "seguro" | "esperado" | "actuals"
  category: "ingresos" | "egresos"
  account_name: string
  account_total: number
  details: AccountDetail[]
}

interface CashFlowAccount {
  id?: string
  organization_id: string
  period_year: number
  period_month: number
  projection_type: "seguro" | "esperado" | "actuals"
  category: "ingresos" | "egresos"
  account_name: string
  account_total: number
  details: AccountDetail[]
}

interface BankAccount {
  id?: string
  organization_id: string
  name: string
  balance: number
  color: string
}

// Typical Inducom-style account templates
const DEFAULT_INGRESOS = [
  "Ventas contado",
  "Cobros a crédito",
  "Servicios técnicos",
  "Contratos postventa",
  "Devoluciones proveedores",
  "Ingresos financieros (intereses)",
  "Otros ingresos",
]
const DEFAULT_EGRESOS = [
  "Compras de inventario",
  "Nómina y beneficios",
  "Comisiones de venta",
  "Alquileres y mantenimiento",
  "Servicios básicos (agua, luz, internet)",
  "Logística (fletes, aduana)",
  "Marketing y publicidad",
  "Impuestos y tasas",
  "Seguros",
  "Honorarios profesionales",
  "Intereses y comisiones bancarias",
  "Capex",
  "Otros egresos",
]

interface CashFlowAppProps {
  locale?: string
}

const DEFAULT_BANKS =  [ ]  //Cambio: Vacío para no mostrar datos falsos
//[
  //{
    //id: "offline-1",
    //name: "Cuenta Principal",
    //balance: 50000,
    //color: "#00005b",
  //},
  //{
    //id: "offline-2",
    //name: "Cuenta Secundaria",
    //balance: 25000,
    //color: "#1e40af",
  //},
//]

type Props = {
  projected: number
  real: number
  decimals?: number
  className?: string
}

export function DeltaBadge({ projected, real, decimals = 1, className = "" }: Props) {
  // ambos 0
  if (projected === 0 && real === 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs
        bg-slate-600/30 text-slate-300 ${className}`}
      >
        <Minus className="h-3 w-3" /> 0%
      </span>
    )
  }

  // sin base para comparar
  if (projected === 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs
        bg-slate-600/30 text-slate-200 ${className}`}
      >
        s/base
      </span>
    )
  }

  const delta = ((real - projected) / projected) * 100
  const pct = Math.abs(delta).toFixed(decimals)

  // igual (tolerancia)
  if (Math.abs(delta) < 1e-4) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs
        bg-slate-600/30 text-slate-300 ${className}`}
      >
        <Minus className="h-3 w-3" /> 0%
      </span>
    )
  }

  // mayor → verde ↑
  if (delta > 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs
        bg-green-500/20 text-green-600 ${className}`}
      >
        <ArrowUpRight className="h-3 w-3" /> {pct}%
      </span>
    )
  }

  // menor → rojo ↓
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs
      bg-red-500/20 text-red-600 ${className}`}
    >
      <ArrowDownRight className="h-3 w-3" /> {pct}%
    </span>
  )
}

// --- DB helper: inserción resiliente en cash_flow_accounts ---
async function insertAccountsResilient(supabaseClient: any, rows: Array<{ category: string } & Record<string, any>>) {
  const tryInsert = async (mappedRows: any[]) => {
    const { data, error } = await supabaseClient.from("cash_flow_accounts").insert(mappedRows).select()
    return { data, error }
  }

  const colMissing = (err: any, col: string) =>
    !!err && (err.code === "42703" || (err.message && err.message.includes(`column "${col}" does not exist`)))

  // Variantes para 'category'
  const catMaps = [
    (r: any) => r, // as-is (usa 'category')
    (r: any) => {
      const { category, ...rest } = r
      return category !== undefined ? { ...rest, account_category: category } : r
    },
    (r: any) => {
      const { category, ...rest } = r
      return category !== undefined ? { ...rest, Category: category } : r
    },
  ]

  // Variantes para el total ('total_amount' → 'account_total' → 'total')
  const totalMaps = [
    (r: any) => r, // as-is (usa 'total_amount')
    (r: any) => {
      const { total_amount, ...rest } = r
      return total_amount !== undefined ? { ...rest, account_total: total_amount } : r
    },
    (r: any) => {
      const { total_amount, ...rest } = r
      return total_amount !== undefined ? { ...rest, total: total_amount } : r
    },
  ]

  // Probar todas las combinaciones de mapeo
  for (const mapCat of catMaps) {
    for (const mapTot of totalMaps) {
      const variant = rows.map((r) => mapTot(mapCat(r)))
      const { data, error } = await tryInsert(variant)
      if (!error) return { data, error: null }

      // Si el error NO es por columnas faltantes, salimos
      const isSchemaErr =
        colMissing(error, "category") ||
        colMissing(error, "account_category") ||
        colMissing(error, "Category") ||
        colMissing(error, "total_amount") ||
        colMissing(error, "account_total") ||
        colMissing(error, "total")

      if (!isSchemaErr) return { data: null, error }
    }
  }

  // Si no funcionó ningún mapeo, avisar de esquema desactualizado
  return {
    data: null,
    error: new Error("Database schema needs to be updated for cash_flow_accounts"),
  }
}

export default function CashFlowApp({ locale = "es" }: CashFlowAppProps) {
  const { user } = useAuth() || { user: null } // Make auth optional
  const {
    executeOperation,
    connectionStatus,
    loading: connectionLoading,
    error: connectionError,
    resetCircuitBreaker,
  } = useRobustSupabase()

  const [isOfflineMode, setIsOfflineMode] = useState(false)
  const [supabase] = useState(() => createClient())

  console.log("[v0] CashFlowApp - User:", user?.id, "Offline Mode:", isOfflineMode)

  const [isLoading, setIsLoading] = useState(false) // Start with false for offline mode
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [organizationId, setOrganizationId] = useState<string | null>("3694d687-3cd2-47e2-b4ff-bf81ad6a2893")

  const [circuitBreakerOpen, setCircuitBreakerOpen] = useState(false)
  const [lastFailureTime, setLastFailureTime] = useState<number | null>(null)
  const [consecutiveFailures, setConsecutiveFailures] = useState(0)
  const CIRCUIT_BREAKER_THRESHOLD = 3
  const CIRCUIT_BREAKER_TIMEOUT = 30000 // 30 seconds

  const [isDebouncing, setIsDebouncing] = useState(false)
  const debounceTimeoutRef = useRef<NodeJS.Timeout>()

  // Selected period
  const today = new Date()
  const [period, setPeriod] = useState({ y: today.getFullYear(), m: today.getMonth() })

  const [monthlyDataSeguro, setMonthlyDataSeguro] = useState<MonthlyData>({})
  const [monthlyDataEsperado, setMonthlyDataEsperado] = useState<MonthlyData>({})
  const [monthlyDataActuals, setMonthlyDataActuals] = useState<MonthlyData>({})

  const [activeTab, setActiveTab] = useState("projectedSeguro")

  const [projectedSeguro, setProjectedSeguro] = useState<CategoryData>({ ingresos: {}, egresos: {} })
  const [projectedEsperado, setProjectedEsperado] = useState<CategoryData>({ ingresos: {}, egresos: {} })
  const [actuals, setActuals] = useState<CategoryData>({ ingresos: {}, egresos: {} })

  const [colorPickerOpen, setColorPickerOpen] = useState<number | null>(null)

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const saveTimeoutRef = useRef<NodeJS.Timeout>()
  const skipNextSave = useRef(false)

  const [editingDetails, setEditingDetails] = useState({})

  const [selectedAccount, setSelectedAccount] = useState<{
    dataType: string
    category: string
    accountName: string
  } | null>(null)

  const [banks, setBanks] = useState<BankAccount[]>[])  //CAMBIO: Define el estado reactivo 'banks' para almacenar la lista de cuentas bancarias y su función actualizadora 'setBanks', inicializándose como un arreglo vacío de tipo <BankAccount[]>.


  /* useState([
    {
      id: "offline-1",
      name: "Cuenta Principal",
      balance: 50000,
      color: "#00005b",
    },
    {
      id: "offline-2",
      name: "Cuenta Secundaria",
      balance: 25000,
      color: "#1e40af",
    },
  ])

  */


  // UI refs for export
  const reportRef = useRef(null)

  // Accounts (editable)
  const [ingresosList, setIngresosList] = useState(DEFAULT_INGRESOS)
  const [egresosList, setEgresosList] = useState(DEFAULT_EGRESOS)

  // Estados para importación de datos
  const [importStatus, setImportStatus] = useState<{
    show: boolean
    type: "success" | "error" | "info"
    message: string
  }>({ show: false, type: "info", message: "" })

  const [importSection, setImportSection] = useState<"projectedSeguro" | "projectedEsperado" | "actuals">("actuals")
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [importPeriod, setImportPeriod] = useState({ y: today.getFullYear(), m: today.getMonth() })

  const [retryCount, setRetryCount] = useState(0)
  const MAX_RETRIES = 3

  const [vistaStartMonth, setVistaStartMonth] = useState("01")
  const [vistaEndMonth, setVistaEndMonth] = useState("06")

  const AUTO_SAVE_DELAY = 2000 // 2 seconds

  const saveFinancialData = useCallback(async () => {
    if (!user || isOfflineMode) {
      console.log("[v0] Skipping save: offline mode or no user")
      return
    }

    console.log(`[v0] Manually saving cash flow data for ${MONTHS[period.m]} ${period.y}...`)
    setIsSaving(true)

    try {
      await manualSave()
      showImportStatus("success", "Datos guardados correctamente")
    } catch (error) {
      console.error("[v0] Manual save failed:", error)
      showImportStatus("error", "Error al guardar los datos")
    } finally {
      setIsSaving(false)
    }
  }, [manualSave, period, user, isOfflineMode, showImportStatus])

  const checkCircuitBreaker = useCallback(() => {
    if (!circuitBreakerOpen) return false

    const now = Date.now()
    if (lastFailureTime && now - lastFailureTime > CIRCUIT_BREAKER_TIMEOUT) {
      console.log("[v0] Circuit breaker timeout reached, resetting")
      setCircuitBreakerOpen(false)
      setConsecutiveFailures(0)
      setLastFailureTime(null)
      return false
    }

    return true
  }, [circuitBreakerOpen, lastFailureTime])

  const recordFailure = useCallback(() => {
    const newFailureCount = consecutiveFailures + 1
    setConsecutiveFailures(newFailureCount)
    setLastFailureTime(Date.now())

    if (newFailureCount >= CIRCUIT_BREAKER_THRESHOLD) {
      console.log("[v0] Circuit breaker opened due to consecutive failures")
      setCircuitBreakerOpen(true)
    }
  }, [consecutiveFailures])

  const recordSuccess = useCallback(() => {
    setConsecutiveFailures(0)
    setLastFailureTime(null)
    if (circuitBreakerOpen) {
      console.log("[v0] Circuit breaker closed after successful operation")
      setCircuitBreakerOpen(false)
    }
  }, [circuitBreakerOpen])

  const debounce = useCallback(
    (func: () => void, delay: number) => {
      if (isDebouncing) {
        console.log("[v0] Operation debounced, skipping")
        return
      }

      setIsDebouncing(true)

      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current)
      }

      debounceTimeoutRef.current = setTimeout(() => {
        setIsDebouncing(false)
        func()
      }, delay)
    },
    [isDebouncing, setIsDebouncing, debounceTimeoutRef],
  )

  // Ejecuta la operación solo si NO estamos offline y el breaker NO está abierto
  const autoSave = useCallback(
    debounce(async () => {
      const orgValidation = validateOrganizationId(organizationId)

      if (!orgValidation.canUseInDatabase) {
        console.log(`[v0] Skipping auto-save: ${orgValidation.reason}`)
        return
      }

      if (!user || isOfflineMode || connectionStatus.circuitBreakerOpen) {
        console.log("[v0] Skipping auto-save: offline mode or circuit breaker open")
        return
      }

      console.log(`[v0] Auto-saving cash flow data for ${MONTHS[period.m]} ${period.y}...`)
      setIsSaving(true)

      try {
        await executeOperation(async () => {
          const sanitizedOrgId = sanitizeUUIDForDatabase(organizationId)
          if (!sanitizedOrgId) {
            throw new Error("Invalid organization ID for database operation")
          }

          logUUIDValidation("Auto-save cash flow", sanitizedOrgId, true)

          // Delete existing projections for this organization and period
          const { error: deleteError } = await supabase
            .from("cash_flow_projections")
            .delete()
            .eq("organization_id", sanitizedOrgId)
            .eq("period_year", period.y)
            .eq("period_month", period.m + 1) // Database uses 1-12, state uses 0-11

          if (deleteError) throw deleteError

          // Delete existing accounts and details for this period
          const { data: existingProjections } = await supabase
            .from("cash_flow_projections")
            .select("id")
            .eq("organization_id", sanitizedOrgId)
            .eq("period_year", period.y)
            .eq("period_month", period.m + 1)

          if (existingProjections && existingProjections.length > 0) {
            const projectionIds = existingProjections.map((p) => p.id)

            // Delete account details first
            const { data: existingAccounts } = await supabase
              .from("cash_flow_accounts")
              .select("id")
              .in("cash_flow_projection_id", projectionIds)

            if (existingAccounts && existingAccounts.length > 0) {
              const accountIds = existingAccounts.map((a) => a.id)
              await supabase.from("cash_flow_account_details").delete().in("cash_flow_account_id", accountIds)
            }

            // Delete accounts
            await supabase.from("cash_flow_accounts").delete().in("cash_flow_projection_id", projectionIds)
          }

          // Create projections for each scenario
          const scenarios = [
            { type: "seguro", data: projectedSeguro },
            { type: "esperado", data: projectedEsperado },
            { type: "actuals", data: actuals },
          ]

          for (const scenario of scenarios) {
            // Create projection record
            const { data: projectionData, error: projectionError } = await supabase
              .from("cash_flow_projections")
              .insert({
                organization_id: sanitizedOrgId,
                user_id: user.id,
                period_year: period.y,
                period_month: period.m + 1, // Database uses 1-12, state uses 0-11
                projection_type: scenario.type,
              })
              .select()
              .single()

            if (projectionError) throw projectionError

            // Save accounts for this projection
            const accountsToSave: any[] = []
            const detailsToSave: any[] = []

            // Process ingresos
            Object.entries(scenario.data.ingresos).forEach(([accountName, account]) => {
              if (account.total > 0 || (account.details && account.details.length > 0)) {
                accountsToSave.push({
                  cash_flow_projection_id: projectionData.id,
                  category: "ingresos",
                  account_name: accountName,
                  total_amount: account.total || 0,
                })

                // Add details for this account
                if (account.details && account.details.length > 0) {
                  account.details.forEach((detail: any) => {
                    if (detail.description && detail.amount) {
                      detailsToSave.push({
                        account_name: accountName,
                        description: detail.description,
                        amount: detail.amount,
                      })
                    }
                  })
                }
              }
            })

            // Process egresos
            Object.entries(scenario.data.egresos).forEach(([accountName, account]) => {
              if (account.total > 0 || (account.details && account.details.length > 0)) {
                accountsToSave.push({
                  cash_flow_projection_id: projectionData.id,
                  category: "egresos",
                  account_name: accountName,
                  total_amount: account.total || 0,
                })

                // Add details for this account
                if (account.details && account.details.length > 0) {
                  account.details.forEach((detail: any) => {
                    if (detail.description && detail.amount) {
                      detailsToSave.push({
                        account_name: accountName,
                        description: detail.description,
                        amount: detail.amount,
                      })
                    }
                  })
                }
              }
            })

            // Insert accounts (resiliente a nombre de columna)
            let accountData: any[] = []
            if (accountsToSave.length > 0) {
              const { data, error: accountError } = await insertAccountsResilient(supabase, accountsToSave)
              if (accountError) throw accountError
              accountData = data || []
            }

            // Insert account details
            if (detailsToSave.length > 0 && accountData.length > 0) {
              const detailsWithAccountIds = detailsToSave
                .map((detail) => {
                  const matchingAccount = accountData.find((acc) => acc.account_name === detail.account_name)
                  return matchingAccount?.id
                    ? { cash_flow_account_id: matchingAccount.id, description: detail.description, amount: detail.amount }
                    : null
                })
                .filter(Boolean) as { cash_flow_account_id: string; description: string; amount: number }[]

              if (detailsWithAccountIds.length > 0) {
                const { error: detailError } = await supabase
                  .from("cash_flow_account_details")
                  .insert(detailsWithAccountIds)
                if (detailError) throw detailError
              }
            }

              // Insert account details
              if (detailsToSave.length > 0) {
                const detailsWithAccountIds = detailsToSave
                  .map((detail) => {
                    const matchingAccount = accountData.find((acc) => acc.account_name === detail.account_name)
                    return {
                      cash_flow_account_id: matchingAccount?.id,
                      description: detail.description,
                      amount: detail.amount,
                    }
                  })
                  .filter((detail) => detail.cash_flow_account_id)

                if (detailsWithAccountIds.length > 0) {
                  const { error: detailError } = await supabase
                    .from("cash_flow_account_details")
                    .insert(detailsWithAccountIds)

                  if (detailError) throw detailError
                }
              }
            }
          }

          // Save bank accounts
          await supabase.from(\"bank_accounts\").delete().eq("organization_id\", sanitizedOrgId)
\
          if (banks.length > 0) {
            const banksToSave = banks.map((bank) => ({
              organization_id: sanitizedOrgId,
              name: bank.name,
              balance: bank.balance,
              color: bank.color,
            }))

            const { error: banksError } = await supabase.from("bank_accounts").insert(banksToSave)
            if (banksError) throw banksError
          }

          // Log activity
          await ActivityLogger.cashFlowUpdate(
            user.id,
            sanitizedOrgId,
            `Actualizó proyecciones de flujo de caja para ${MONTHS[period.m]} ${period.y}`,
          )
        }, \"Auto-save cash flow data") // Added context for executeOperation

        setHasUnsavedChanges(false)
        console.log(\`[v0] Auto-save completed successfully for ${MONTHS[period.m]} ${period.y}\`)\
      } catch (error) {\
        console.error(\"[v0] Auto-save failed:", error)
\
  if (error.message?.includes("Database schema needs to be updated")) {
    showImportStatus("error", "Error de base de datos: ejecute el script de migración más reciente")
  } else {
    showImportStatus("error", "Error al guardar automáticamente")
  }

  throw error
}
finally
{
  \
        setIsSaving(false)
}
}), AUTO_SAVE_DELAY),\
    [
      debounce,
      organizationId,
      user,
      isOfflineMode,
      connectionStatus.circuitBreakerOpen,
      period.m,
      period.y,
      projectedSeguro,
      projectedEsperado,
      actuals,
      banks,
      executeOperation,
      supabase,
      hasUnsavedChanges, // Added hasUnsavedChanges to dependencies
      showImportStatus,
      setIsSaving,
      setHasUnsavedChanges,
      setError,
      recordFailure,
      recordSuccess,
      setIsLoading,
      setOrganizationId,
      setCircuitBreakerOpen,
      setConsecutiveFailures,
      setLastFailureTime,
      loadUserOrganization,
      loadCashFlowData,
      setIsOfflineMode,
      setImportStatus,
      setImportSection,
      setShowImportDialog,
      setImportPeriod,
      setRetryCount,
      MAX_RETRIES,
      debounceTimeoutRef,
      isDebouncing,
      setIsDebouncing,
      saveTimeoutRef,
      activeTab,
      setActiveTab,
      ingresosList,
      setIngresosList,
      egresosList,
      setEgresosList,
      setColorPickerOpen,
      colorPickerOpen,
      setEditingDetails,
      editingDetails,
      setSelectedAccount,
      selectedAccount,
      setBanks,
      reportRef,
      vistaStartMonth,
      setVistaStartMonth,
      vistaEndMonth,
      setVistaEndMonth,
      AUTO_SAVE_DELAY,
    ],
  )

const manualSave = useCallback(async () => {
  const orgValidation = validateOrganizationId(organizationId)

  if (!orgValidation.canUseInDatabase) {
    console.log(`[v0] Skipping manual save: ${orgValidation.reason}`)
    return
  }

  if (!user || isOfflineMode || connectionStatus.circuitBreakerOpen) {
    console.log("[v0] Skipping manual save: offline mode or circuit breaker open")
    return
  }

  await executeOperation(async () => {
      const sanitizedOrgId = sanitizeUUIDForDatabase(organizationId)
      if (!sanitizedOrgId) {
        throw new Error("Invalid organization ID for database operation")
      }

      logUUIDValidation("Manual save cash flow", sanitizedOrgId, true)

      // Delete existing projections for this organization and period
      const { error: deleteError } = await supabase
        .from("cash_flow_projections")
        .delete()
        .eq("organization_id", sanitizedOrgId)
        .eq("period_year", period.y)
        .eq("period_month", period.m + 1) // Database uses 1-12, state uses 0-11

      if (deleteError) throw deleteError

      // Delete existing accounts and details for this period
      const { data: existingProjections } = await supabase
        .from("cash_flow_projections")
        .select("id")
        .eq("organization_id", sanitizedOrgId)
        .eq("period_year", period.y)
        .eq("period_month", period.m + 1)

      if (existingProjections && existingProjections.length > 0) {
        const projectionIds = existingProjections.map((p) => p.id)

        // Delete account details first
        const { data: existingAccounts } = await supabase
          .from("cash_flow_accounts")
          .select("id")
          .in("cash_flow_projection_id", projectionIds)

        if (existingAccounts && existingAccounts.length > 0) {
          const accountIds = existingAccounts.map((a) => a.id)
          await supabase.from("cash_flow_account_details").delete().in("cash_flow_account_id", accountIds)
        }

        // Delete accounts
        await supabase.from("cash_flow_accounts").delete().in("cash_flow_projection_id", projectionIds)
      }

      // Create projections for each scenario
      const scenarios = [
        { type: "seguro", data: projectedSeguro },
        { type: "esperado", data: projectedEsperado },
        { type: "actuals", data: actuals },
      ]

      for (const scenario of scenarios) {
        // Create projection record
        const { data: projectionData, error: projectionError } = await supabase
          .from("cash_flow_projections")
          .insert({
            organization_id: sanitizedOrgId,
            user_id: user.id,
            period_year: period.y,
            period_month: period.m + 1, // Database uses 1-12, state uses 0-11
            projection_type: scenario.type,
          })
          .select()
          .single()

        if (projectionError) throw projectionError

        // Save accounts for this projection
        const accountsToSave: any[] = []
        const detailsToSave: any[] = []

        // Process ingresos
        Object.entries(scenario.data.ingresos).forEach(([accountName, account]) => {
          if (account.total > 0 || (account.details && account.details.length > 0)) {
            accountsToSave.push({
              cash_flow_projection_id: projectionData.id,
              category: "ingresos",
              account_name: accountName,
              total_amount: account.total || 0,
            })

            // Add details for this account
            if (account.details && account.details.length > 0) {
              account.details.forEach((detail: any) => {
                if (detail.description && detail.amount) {
                  detailsToSave.push({
                    account_name: accountName,
                    description: detail.description,
                    amount: detail.amount,
                  })
                }
              })
            }
          }
        })

        // Process egresos
        Object.entries(scenario.data.egresos).forEach(([accountName, account]) => {
          if (account.total > 0 || (account.details && account.details.length > 0)) {
            accountsToSave.push({
              cash_flow_projection_id: projectionData.id,
              category: "egresos",
              account_name: accountName,
              total_amount: account.total || 0,
            })

            // Add details for this account
            if (account.details && account.details.length > 0) {
              account.details.forEach((detail: any) => {
                if (detail.description && detail.amount) {
                  detailsToSave.push({
                    account_name: accountName,
                    description: detail.description,
                    amount: detail.amount,
                  })
                }
              })
            }
          }
        })

        // Insert accounts (resiliente a nombres de columnas)
        let accountData: any[] = []
        if (accountsToSave.length > 0) {
          const { data, error: accountError } = await insertAccountsResilient(supabase, accountsToSave)
          if (accountError) throw accountError
          accountData = data || []
        }

        // Insert account details
        if (detailsToSave.length > 0 && accountData.length > 0) {
          const detailsWithAccountIds = detailsToSave
            .map((detail) => {
              const matchingAccount = accountData.find((acc) => acc.account_name === detail.account_name)
              return matchingAccount?.id
                ? { cash_flow_account_id: matchingAccount.id, description: detail.description, amount: detail.amount }
                : null
            })
            .filter(Boolean) as { cash_flow_account_id: string; description: string; amount: number }[]

          if (detailsWithAccountIds.length > 0) {
            const { error: detailError } = await supabase
              .from("cash_flow_account_details")
              .insert(detailsWithAccountIds)
            if (detailError) throw detailError
          }
        }

          // Insert account details
          if (detailsToSave.length > 0) {
            const detailsWithAccountIds = detailsToSave
              .map((detail) => {
                const matchingAccount = accountData.find((acc) => acc.account_name === detail.account_name)
                return {
                  cash_flow_account_id: matchingAccount?.id,
                  description: detail.description,
                  amount: detail.amount,
                }
              })
              .filter((detail) => detail.cash_flow_account_id)

            if (detailsWithAccountIds.length > 0) {
              const { error: detailError } = await supabase
                .from("cash_flow_account_details")
                .insert(detailsWithAccountIds)

              if (detailError) throw detailError
            }
          }
        }
      }

      // Save bank accounts
      await supabase.from(\"bank_accounts\").delete().eq("organization_id\", sanitizedOrgId)
\
  if (banks.length > 0) {
    \
    const banksToSave = banks.map((bank) => ({
      organization_id: sanitizedOrgId,
      name: bank.name,
      balance: bank.balance,
      color: bank.color,
    }))

    const { error: banksError } = await supabase.from("bank_accounts").insert(banksToSave)
    if (banksError) throw banksError
  }

  // Log activity
  await ActivityLogger.cashFlowUpdate(
    user.id,
    sanitizedOrgId,
    `Guardó manualmente proyecciones de flujo de caja para ${MONTHS[period.m]} ${period.y}`,
  )
}, "Manual save cash flow data")

setHasUnsavedChanges(false)
console.log(`[v0] Manual save completed successfully for ${MONTHS[period.m]} ${period.y}`)
}, [
    organizationId,\
    user,
    isOfflineMode,
    connectionStatus.circuitBreakerOpen,
    period.m,
    period.y,
    projectedSeguro,
    projectedEsperado,
    actuals,
    banks,
    executeOperation,
    supabase,
    setHasUnsavedChanges,
    showImportStatus,
    setIsSaving,
  ])

const handleResetCircuitBreakerWithAutoSave = useCallback(async () => {
  console.log("[v0] Manually resetting circuit breaker...")

  resetCircuitBreaker()

  // Wait a moment for the reset to take effect
  await new Promise((resolve) => setTimeout(resolve, 1000))

  console.log("[v0] Circuit breaker reset successfully")
  showImportStatus("success", "Conexión restablecida")

  // Try to auto-save again after reset
  if (hasUnsavedChanges) {
    try {
      await autoSave()
    } catch (error) {
      console.error("[v0] Auto-save failed after circuit breaker reset:", error)
      showImportStatus("error", "Error al guardar después del reinicio")
    }
  }
}, [resetCircuitBreaker, hasUnsavedChanges, autoSave, showImportStatus])

const translations = {
  es: {
    month: "Mes",
    year: "Año",
    selectMonth: "Seleccionar mes",
    income: "Ingresos",
    expenses: "Egresos",
    netFlow: "Flujo Neto",
    projectedSecure: "Proyectado",
    projectedExpected: "Proyectado Total",
    actual: "Real",
    positiveFlow: "Flujo positivo",
    negativeFlow: "Flujo negativo",
    colors: "Colores",
    importExcel: "Importar Excel",
    export: "Exportar",
    loading: "Cargando...",
    saving: "Guardando...",
    saved: "Guardado",
    error: "Error",
    success: "Éxito",
    accountDetails: "Detalles de la cuenta",
    calculatedTotal: "Total calculado",
    basedOnDetails: "Basado en {count} detalles",
    addRow: "Agregar fila",
    saveChanges: "Guardar cambios",
    noDetailsAdded: "No se han agregado detalles",
    clickAddRow: "Haz clic en 'Agregar fila' para comenzar",
    addFirstRow: "Agregar primera fila",
    description: "Descripción",
    amount: "Monto",
    actions: "Acciones",
    unsavedChanges: "Hay cambios sin guardar",
    bankBalances: "Saldos Bancarios",
    done: "Listo",
    cumulativeBalance: "Saldo acumulado",
    estimatedBalance: "Saldo Estimado",
  },
  en: {
    month: "Month",
    year: "Year",
    selectMonth: "Select month",
    income: "Income",
    expenses: "Expenses",
    netFlow: "Net Flow",
    projectedSecure: "Projected",
    projectedExpected: "Projected Total",
    actual: "Actual",
    positiveFlow: "Positive flow",
    negativeFlow: "Negative flow",
    colors: "Colors",
    importExcel: "Import Excel",
    export: "Export",
    loading: "Loading...",
    saving: "Saving...",
    saved: "Saved",
    error: "Error",
    success: "Success",
    accountDetails: "Account Details",
    calculatedTotal: "Calculated Total",
    basedOnDetails: "Based on {count} details",
    addRow: "Add Row",
    saveChanges: "Save Changes",
    noDetailsAdded: "No Details Added",
    clickAddRow: "Click 'Add Row' to start",
    addFirstRow: "Add First Row",
    description: "Description",
    amount: "Amount",
    actions: "Actions",
    unsavedChanges: "Unsaved Changes",
    bankBalances: "Bank Balances",
    done: "Done",
    cumulativeBalance: "Cumulative Balance",
  },
}

const t = {
  ...translations[locale],
  proyectadoEsperado: locale === "es" ? "Proyectado Total" : "Projected Total",
  esperado: locale === "es" ? "Total" : "Total",
  graficoProyectadoEsperado: locale === "es" ? "Gráfico - Proyectado (Total)" : "Chart - Projected (Total)",
  proyectadoTotal: locale === "es" ? "Proyectado - TOTAL" : "Projected - TOTAL",
}

const calculateAccountTotal = useCallback((account: { total: number; details: AccountDetail[] }) => {
  if (!account) return 0
  return account.details?.reduce((sum, detail) => sum + (detail.amount || 0), 0) || account.total || 0
}, [])

const sumCategoryData = useCallback((categoryData: AccountData) => {
  if (!categoryData || typeof categoryData !== "object") return 0

  return Object.values(categoryData).reduce((sum, account) => {
    if (!account) return sum

    // Si hay detalles, sumar los detalles, sino usar el total
    if (account.details && Array.isArray(account.details) && account.details.length > 0) {
      const detailsSum = account.details.reduce((detailSum, detail) => {
        return detailSum + (Number(detail.amount) || 0)
      }, 0)
      return sum + detailsSum
    }

    return sum + (Number(account.total) || 0)
  }, 0)
}, [])

const seguroTotal = useMemo(
  () => ({
    ingresos: sumCategoryData(projectedSeguro.ingresos),
    egresos: sumCategoryData(projectedSeguro.egresos),
  }),
  [projectedSeguro, sumCategoryData],
)

const getCombinedProjectedData = useCallback(() => {
  const combined: CategoryData = { ingresos: {}, egresos: {} }

  // Combinar ingresos - asegurarse de sumar correctamente
  const allIngresosAccounts = new Set([
    ...Object.keys(projectedSeguro.ingresos || {}),
    ...Object.keys(projectedEsperado.ingresos || {}),
  ])

  allIngresosAccounts.forEach((accountName) => {
    const seguroAccount = projectedSeguro.ingresos[accountName] || { total: 0, details: [] }
    const esperadoAccount = projectedEsperado.ingresos[accountName] || { total: 0, details: [] }

    // Calcular total sumando detalles o usando el total directo
    const seguroTotal =
      seguroAccount.details?.length > 0
        ? seguroAccount.details.reduce((sum, detail) => sum + (detail.amount || 0), 0)
        : seguroAccount.total || 0

    const esperadoTotal =
      esperadoAccount.details?.length > 0
        ? esperadoAccount.details.reduce((sum, detail) => sum + (detail.amount || 0), 0)
        : esperadoAccount.total || 0

    const total = seguroTotal + esperadoTotal

    // Combinar detalles (evitar duplicados)
    const combinedDetails = [...(seguroAccount.details || []), ...(esperadoAccount.details || [])]

    combined.ingresos[accountName] = {
      total: total,
      details: combinedDetails,
    }
  })

  // Combinar egresos - asegurarse de sumar correctamente
  const allEgresosAccounts = new Set([
    ...Object.keys(projectedSeguro.egresos || {}),
    ...Object.keys(projectedEsperado.egresos || {}),
  ])

  allEgresosAccounts.forEach((accountName) => {
    const seguroAccount = projectedSeguro.egresos[accountName] || { total: 0, details: [] }
    const esperadoAccount = projectedEsperado.egresos[accountName] || { total: 0, details: [] }

    // Calcular total sumando detalles o usando el total directo
    const seguroTotal =
      seguroAccount.details?.length > 0
        ? seguroAccount.details.reduce((sum, detail) => sum + (detail.amount || 0), 0)
        : seguroAccount.total || 0

    const esperadoTotal =
      esperadoAccount.details?.length > 0
        ? esperadoAccount.details.reduce((sum, detail) => sum + (detail.amount || 0), 0)
        : esperadoAccount.total || 0

    const total = seguroTotal + esperadoTotal

    // Combinar detalles (evitar duplicados)
    const combinedDetails = [...(seguroAccount.details || []), ...(esperadoAccount.details || [])]

    combined.egresos[accountName] = {
      total: total,
      details: combinedDetails,
    }
  })

  return combined
}, [projectedSeguro, projectedEsperado])

// Luego agrega esto inmediatamente después:
const combinedProjectedData = useMemo(() => getCombinedProjectedData(), [getCombinedProjectedData])

const esperadoTotal = useMemo(
  () => ({
    ingresos: sumCategoryData(projectedEsperado.ingresos),
    egresos: sumCategoryData(projectedEsperado.egresos),
  }),
  [projectedEsperado, sumCategoryData],
)

const actualsTotal = useMemo(
  () => ({
    ingresos: sumCategoryData(actuals.ingresos),
    egresos: sumCategoryData(actuals.egresos),
  }),
  [actuals, sumCategoryData],
)

// Net flows (algebraic sums). IMPORTANT RULE:
// "El flujo neto total proyectado es la suma algebraica de los proyectados parciales seguro y esperado"

const flujoNetoProyectado = useMemo(() => {
  const seguro = seguroTotal.ingresos - seguroTotal.egresos
  const esperado = esperadoTotal.ingresos - esperadoTotal.egresos
  return seguro + esperado // algebraic sum
}, [seguroTotal, esperadoTotal])

const flujoNetoReal = useMemo(() => actualsTotal.ingresos - actualsTotal.egresos, [actualsTotal])

const proyectadoIngresos = useMemo(() => {
  return Object.values(combinedProjectedData.ingresos).reduce((sum, account) => {
    return sum + (calculateAccountTotal(account) || 0)
  }, 0)
}, [combinedProjectedData.ingresos, calculateAccountTotal])

const proyectadoEgresos = useMemo(() => {
  return Object.values(combinedProjectedData.egresos).reduce((sum, account) => {
    return sum + (calculateAccountTotal(account) || 0)
  }, 0)
}, [combinedProjectedData.egresos, calculateAccountTotal])

const totalBankBalances = banks.reduce((sum, bank) => sum + (bank.balance || 0), 0)

// Acumulado hasta la fecha should be the starting balance, not include current month projections
const acumuladoHastaFecha = useMemo(() => {
  // This should be the actual accumulated balance from previous periods
  // For now, we'll use bank balances as the starting point
  return totalBankBalances
}, [totalBankBalances])

// Charts data
const chartProjected = useMemo(
  () => [
    {
      name: "Ingresos",
      Seguro: seguroTotal?.ingresos || 0,
      Esperado: esperadoTotal?.ingresos || 0,
    },
    {
      name: "Egresos",
      Seguro: seguroTotal?.egresos || 0,
      Esperado: esperadoTotal?.egresos || 0,
    },
    {
      name: "Flujo Neto",
      Seguro: (seguroTotal?.ingresos || 0) - (seguroTotal?.egresos || 0),
      Esperado: (esperadoTotal?.ingresos || 0) - (esperadoTotal?.egresos || 0),
    },
  ],
  [seguroTotal, esperadoTotal],
)

const chartActuals = useMemo(
  () => [
    { name: "Ingresos", Real: actualsTotal?.ingresos || 0 },
    { name: "Egresos", Real: actualsTotal?.egresos || 0 },
    { name: "Flujo Neto", Real: (actualsTotal?.ingresos || 0) - (actualsTotal?.egresos || 0) },
  ],
  [actualsTotal],
)

const chartTotal = useMemo(
  () => [
    { name: "Ingresos", Total: proyectadoIngresos }, // Sum of seguro + esperado
    { name: "Egresos", Total: proyectadoEgresos }, // Sum of seguro + esperado
    { name: "Flujo Neto", Total: flujoNetoProyectado }, // Algebraic sum
  ],
  [proyectadoIngresos, proyectadoEgresos, flujoNetoProyectado],
)

const pieBanks = useMemo(() => {
  if (!banks || banks.length === 0) {
    return [{ name: "Sin datos", value: 0, pct: 100 }]
  }

  const total = banks.reduce((a, b) => a + (Number(b.balance) || 0), 0)

  if (total === 0) {
    return banks.map((b) => ({
      name: b.name || "Banco",
      value: 0,
      pct: 0,
    }))
  }

  return banks.map((b) => ({
    name: b.name || "Banco",
    value: Number(b.balance) || 0,
    pct: ((Number(b.balance) || 0) / total) * 100,
  }))
}, [banks])

// Calculate totals by type
const totalIngresosByType = useMemo(
  () => ({
    seguro: seguroTotal?.ingresos || 0,
    esperado: esperadoTotal?.ingresos || 0,
    actuals: actualsTotal?.ingresos || 0,
  }),
  [seguroTotal, esperadoTotal, actualsTotal],
)

const totalEgresosByType = useMemo(
  () => ({
    seguro: seguroTotal?.egresos || 0,
    esperado: esperadoTotal?.egresos || 0,
    actuals: actualsTotal?.egresos || 0,
  }),
  [seguroTotal, esperadoTotal, actualsTotal],
)

const netFlowByType = useMemo(
  () => ({
    seguro: totalIngresosByType.seguro - totalEgresosByType.seguro,
    esperado: totalIngresosByType.esperado - totalEgresosByType.esperado,
    actuals: totalIngresosByType.actuals - totalEgresosByType.actuals,
  }),
  [totalIngresosByType, totalEgresosByType],
)

// Don't add acumuladoHastaFecha since it's already included in bank balances
// Just use the projected net flow
const cumulativeBalance = useMemo(() => {
  return totalBankBalances + flujoNetoProyectado
}, [totalBankBalances, flujoNetoProyectado])

const estimatedBalance = useMemo(() => {
  const totalBankBalance = banks.reduce((sum, bank) => sum + (bank.balance || 0), 0)
  return totalBankBalance + flujoNetoProyectado // Usar flujoNetoProyectado en lugar de netFlowByType.seguro
}, [banks, flujoNetoProyectado])

const monthlyPercentageData = useMemo(() => {
  const months = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ]
  const startIdx = Number.parseInt(vistaStartMonth) - 1
  const endIdx = Number.parseInt(vistaEndMonth) - 1

  const data = []
  for (let i = startIdx; i <= endIdx; i++) {
    // Calculate percentage based on real data (actuals)
    const totalReal = actualsTotal.ingresos + actualsTotal.egresos
    const ingresosPercentage = totalReal > 0 ? (actualsTotal.ingresos / totalReal) * 100 : 0
    const egresosPercentage = totalReal > 0 ? (actualsTotal.egresos / totalReal) * 100 : 0

    data.push({
      month: months[i],
      ingresos: ingresosPercentage,
      egresos: egresosPercentage,
    })
  }
  return data
}, [vistaStartMonth, vistaEndMonth, actualsTotal])

const updateAccountDetail = useCallback(
  (
    setter: React.Dispatch<React.SetStateAction<CategoryData>>,
    category: string,
    accountName: string,
    detailId: string,
    field: string,
    value: any,
  ) => {
    setter((prev) => {
      const updatedCategoryData = { ...prev }
      if (!updatedCategoryData[category]) {
        updatedCategoryData[category] = {}
      }
      if (!updatedCategoryData[category][accountName]) {
        updatedCategoryData[category][accountName] = { total: 0, details: [] }
      }

      const detailIndex = updatedCategoryData[category][accountName].details.findIndex((d) => d.id === detailId)

      if (detailIndex !== -1) {
        const updatedDetails = [...updatedCategoryData[category][accountName].details]
        updatedDetails[detailIndex] = { ...updatedDetails[detailIndex], [field]: value }
        updatedCategoryData[category][accountName].details = updatedDetails
      }

      return updatedCategoryData
    })
  },
  [],
)

const addAccountDetail = useCallback(
  (
    setter: React.Dispatch<React.SetStateAction<CategoryData>>,
    category: string,
    accountName: string,
    description: string,
    amount: number,
  ) => {
    setter((prev) => {
      const updatedCategoryData = { ...prev }
      if (!updatedCategoryData[category]) {
        updatedCategoryData[category] = {}
      }
      if (!updatedCategoryData[category][accountName]) {
        updatedCategoryData[category][accountName] = { total: 0, details: [] }
      }

      const newDetail: AccountDetail = {
        id: `new-${Date.now()}`,
        description: description,
        amount: amount,
      }

      updatedCategoryData[category][accountName].details = [
        ...updatedCategoryData[category][accountName].details,
        newDetail,
      ]
      return updatedCategoryData
    })
  },
  [],
)

const removeAccountDetail = useCallback(
  (
    setter: React.Dispatch<React.SetStateAction<CategoryData>>,
    category: string,
    accountName: string,
    detailId: string,
  ) => {
    setter((prev) => {
      const updatedCategoryData = { ...prev }
      if (!updatedCategoryData[category]) {
        updatedCategoryData[category] = {}
      }
      if (!updatedCategoryData[category][accountName]) {
        updatedCategoryData[category][accountName] = { total: 0, details: [] }
      }

      updatedCategoryData[category][accountName].details = updatedCategoryData[category][accountName].details.filter(
        (d) => d.id !== detailId,
      )
      return updatedCategoryData
    })
  },
  [],
)

const openAccountModal = useCallback(
  (dataType: string, category: string, accountName: string) => {
    setSelectedAccount({ dataType, category, accountName })
  },
  [setSelectedAccount],
)

const closeAccountModal = useCallback(() => {
  setSelectedAccount(null)
}, [setSelectedAccount])

const addAccount = useCallback(
  (setter: React.Dispatch<React.SetStateAction<CategoryData>>, category: string) => {
    const newAccountName = prompt("Ingrese el nombre de la nueva cuenta:")
    if (newAccountName) {
      // Add to the current scenario
      setter((prev) => {
        const updatedCategoryData = { ...prev }
        if (!updatedCategoryData[category]) {
          updatedCategoryData[category] = {}
        }
        updatedCategoryData[category][newAccountName] = { total: 0, details: [] }
        return updatedCategoryData
      })

      // Also add to all other scenarios
      setProjectedSeguro((prev) => {
        let updatedCategoryData = { ...prev }
        if (!updatedCategoryData[category]) {
          updatedCategoryData = {}
        }
        if (!updatedCategoryData[category][newAccountName]) {
          updatedCategoryData[category][newAccountName] = { total: 0, details: [] }
        }
        return updatedCategoryData
      })

      setProjectedEsperado((prev) => {
        let updatedCategoryData = { ...prev }
        if (!updatedCategoryData[category]) {
          updatedCategoryData = {}
        }
        if (!updatedCategoryData[category][newAccountName]) {
          updatedCategoryData[category][newAccountName] = { total: 0, details: [] }
        }
        return updatedCategoryData
      })
    }
  },
  [setProjectedSeguro, setProjectedEsperado],
)

const addBank = useCallback(() => {
  setBanks((prev) => [...prev, { name: "Nuevo Banco", balance: 0, color: "#7dd3fc" }])
}, [setBanks])

const updateBank = useCallback(
  (index: number, field: string, value: any) => {
    setBanks((prev) => {
      const newBanks = [...prev]
      newBanks[index] = { ...newBanks[index], [field]: value }
      return newBanks
    })
    setHasUnsavedChanges(true)
  },
  [setBanks, setHasUnsavedChanges],
)

const validateAndSanitizeData = useCallback((data: any) => {
  if (!data || typeof data !== "object") {
    console.warn("[v0] Invalid data provided, using defaults")
    return { ingresos: {}, egresos: {} }
  }

  const sanitized = { ingresos: {}, egresos: {} }

  // Validate and sanitize ingresos
  if (data.ingresos && typeof data.ingresos === "object") {
    Object.entries(data.ingresos).forEach(([key, value]: [string, any]) => {
      if (value && typeof value === "object") {
        sanitized.ingresos[key] = {
          total: Number(value.total) || 0,
          details: Array.isArray(value.details)
            ? value.details
                .filter(
                  (detail) =>
                    detail &&
                    typeof detail === "object" &&
                    typeof detail.id === "string" &&
                    typeof detail.description === "string" &&
                    !isNaN(Number(detail.amount)),
                )
                .map((detail) => ({
                  id: String(detail.id),
                  description: String(detail.description),
                  amount: Number(detail.amount) || 0,
                }))
            : [],
        }
      }
    })
  }

  // Validate and sanitize egresos
  if (data.egresos && typeof data.egresos === "object") {
    Object.entries(data.egresos).forEach(([key, value]: [string, any]) => {
      if (value && typeof value === "object") {
        sanitized.egresos[key] = {
          total: Number(value.total) || 0,
          details: Array.isArray(value.details)
            ? value.details
                .filter(
                  (detail) =>
                    detail &&
                    typeof detail === "object" &&
                    typeof detail.id === "string" &&
                    typeof detail.description === "string" &&
                    !isNaN(Number(detail.amount)),
                )
                .map((detail) => ({
                  id: String(detail.id),
                  description: String(detail.description),
                  amount: Number(detail.amount) || 0,
                }))
            : [],
        }
      }
    })
  }

  return sanitized
}, [])

const handleError = useCallback(
  (error: any, context: string) => {
    console.error(`[v0] Error in ${context}:`, error)

    let userMessage = "Ha ocurrido un error inesperado"

    if (error?.code === "42P01") {
      userMessage = "Las tablas de la base de datos no están configuradas. Usando modo offline."
      setIsOfflineMode(true)
    } else if (error?.code === "23505") {
      userMessage = "Datos duplicados detectados. Intentando recuperar..."
    } else if (error?.message?.includes("network") || error?.message?.includes("fetch")) {
      userMessage = "Error de conexión. Verificando conectividad..."
    } else if (error?.message?.includes("timeout")) {
      userMessage = "La operación tardó demasiado. Reintentando..."
    }

    setError(userMessage)

    // Auto-clear error after 10 seconds
    setTimeout(() => {
      setError(null)
    }, 10000)
  },
  [setError, setIsOfflineMode],
)

const loadUserOrganization = useCallback(async () => {
  if (!user || isOfflineMode) return

  // Use hardcoded organization ID for this project
  const hardcodedOrgId = "3694d687-3cd2-47e2-b4ff-bf81ad6a2893"
  setOrganizationId(hardcodedOrgId)
  console.log(`[v0] Using hardcoded organization ID: ${hardcodedOrgId}`)
}, [user, isOfflineMode, setOrganizationId])

const loadCashFlowData = useCallback(async () => {
  if (!organizationId || isOfflineMode) {
    console.log("[v0] Skipping load: organizationId or offline mode")
    setBanks(DEFAULT_BANKS) // Ensure default banks are set if offline or no org
    return
  }

  if (connectionStatus.circuitBreakerOpen) {
    console.log("[v0] Skipping load: circuit breaker open")
    setBanks(DEFAULT_BANKS)
    return
  }

  if (retryCount >= MAX_RETRIES) {
    console.log("[v0] Max retries reached for cash flow data, using defaults")
    setBanks(DEFAULT_BANKS)
    return
  }

  try {
    await executeOperation(async () => {
      const sanitizedOrgId = sanitizeUUIDForDatabase(organizationId)
      if (!sanitizedOrgId) {
        throw new Error("Invalid organization ID for database query")
      }

      logUUIDValidation("Load cash flow data", sanitizedOrgId, true)

      const projectionsPromise = supabase
        .from("cash_flow_projections")
        .select("*")
        .eq("organization_id", sanitizedOrgId)

      const banksPromise = supabase.from("bank_accounts").select("*").eq("organization_id", sanitizedOrgId)

      const [projectionsResult, banksResult] = await Promise.all([projectionsPromise, banksPromise])

      if (banksResult.data && banksResult.data.length > 0) {
        setBanks(banksResult.data)
      } else {
        setBanks(DEFAULT_BANKS)
      }
    }, "Load cash flow data")
  } catch (error) {
    console.error("[v0] Failed to load cash flow data:", error)
    setBanks(DEFAULT_BANKS)
  }
}, [
  organizationId,
  retryCount,
  executeOperation,
  connectionStatus.circuitBreakerOpen,
  setBanks,
  DEFAULT_BANKS,
  MAX_RETRIES,
]) // Added connectionStatus to dependencies

useEffect(() => {
  if (user && !isOfflineMode) {
    console.log("[v0] User effect triggered, user:", user.id, "offline:", isOfflineMode)
    if (isDebouncing) {
      console.log("[v0] Operation debounced, skipping")
      return
    }
    setIsDebouncing(true)
    debounceTimeoutRef.current = setTimeout(() => {
      setIsDebouncing(false)
      loadUserOrganization()
    }, 300)
  }
  return () => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current)
    }
  }
}, [user, isOfflineMode, loadUserOrganization, isDebouncing, setIsDebouncing, debounceTimeoutRef])

useEffect(() => {
  if (organizationId && organizationId !== "offline-org" && !isOfflineMode) {
    console.log("[v0] Organization effect triggered, organizationId:", organizationId, "offline:", isOfflineMode)
    if (isDebouncing) {
      console.log("[v0] Operation debounced, skipping")
      return
    }
    setIsDebouncing(true)
    debounceTimeoutRef.current = setTimeout(() => {
      setIsDebouncing(false)
      loadCashFlowData()
    }, 300)
  }

  if (connectionStatus.circuitBreakerOpen) {
    console.log("[v0] Skipping org effect: circuit breaker open")
    return
  }

  return () => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current)
    }
  }
}, [
  organizationId,
  isOfflineMode,
  loadCashFlowData,
  isDebouncing,
  connectionStatus.circuitBreakerOpen,
  setIsDebouncing,
  debounceTimeoutRef,
]) // Added connectionStatus to dependencies

useEffect(() => {
  if (hasUnsavedChanges && !isOfflineMode && typeof autoSave === "function") {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    saveTimeoutRef.current = setTimeout(() => {
      try {
        autoSave()
      } catch (error) {
        console.error("[v0] Error calling autoSave:", error)
      }
    }, 2000)
  }

  return () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
  }
}, [hasUnsavedChanges, isOfflineMode, autoSave, saveTimeoutRef])

useEffect(() => {
  return () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current)
    }
  }
}, [saveTimeoutRef, debounceTimeoutRef])

const showImportStatus = (type: "success" | "error" | "info", message: string) => {
  setImportStatus({ show: true, type, message })
  setTimeout(() => setImportStatus({ show: false, type: "info", message: "" }), 5000)
}

const handleImportExcel = (event: React.ChangeEvent<HTMLInputElement>) => {
  const file = event.target.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target?.result as ArrayBuffer)
      const workbook = XLSX.read(data, { type: "array" })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[]

      if (jsonData.length === 0) {
        showImportStatus("error", "El archivo Excel está vacío")
        return
      }

      // Validate required columns
      const requiredColumns = ["Categoria", "Cuenta", "Detalle", "Monto"]
      const firstRow = jsonData[0]
      const missingColumns = requiredColumns.filter((col) => !(col in firstRow))

      if (missingColumns.length > 0) {
        showImportStatus("error", `Faltan columnas requeridas: ${missingColumns.join(", ")}`)
        return
      }

      // Process imported data
      const importedData: CategoryData = { ingresos: {}, egresos: {} }

      jsonData.forEach((row, index) => {
        try {
          const categoria = String(row.Categoria).toLowerCase()
          const cuenta = String(row.Cuenta)
          const detalle = String(row.Detalle)
          const monto = Number(row.Monto) || 0

          if (!["ingresos", "egresos"].includes(categoria)) {
            console.warn(`Fila ${index + 1}: Categoría inválida "${categoria}"`)
            return
          }

          if (!importedData[categoria][cuenta]) {
            importedData[categoria][cuenta] = { total: 0, details: [] }
          }

          importedData[categoria][cuenta].details.push({
            id: `imported-${Date.now()}-${index}`,
            description: detalle,
            amount: monto,
          })

          importedData[categoria][cuenta].total += monto
        } catch (error) {
          console.error(`Error procesando fila ${index + 1}:`, error)
        }
      })

      // Apply imported data to selected section
      const setterMap = {
        projectedSeguro: setProjectedSeguro,
        projectedEsperado: setProjectedEsperado,
        actuals: setActuals,
      }

      const setter = setterMap[importSection]
      setter(importedData)

      showImportStatus("success", `Importados ${jsonData.length} registros correctamente`)
      setShowImportDialog(false)
    } catch (error) {
      console.error("Error importing Excel:", error)
      showImportStatus("error", "Error al procesar el archivo Excel")
    }
  }
  reader.readAsArrayBuffer(file)
}

const dashboardRef = useRef<HTMLDivElement>(null)

const exportPDF = async () => {
  try {
    console.log("[v0] Starting PDF export for cash flow analysis...")

    const monthName = MONTHS[period.m]
    const yearStr = period.y.toString()

    // Create comprehensive cash flow data for PDF
    const cashFlowData = {
      title: `Análisis de Flujo de Caja - ${monthName} ${yearStr}`,
      period: `${monthName} ${yearStr}`,
      organization: user?.organization_name || "Mi Organización",
      generatedDate: new Date().toLocaleDateString("es-ES"),

      // Projected data (Seguro)
      projectedSeguro: {
        ingresos: Object.entries(projectedSeguro.ingresos).map(([name, account]) => ({
          name,
          total: account.total || 0,
          details: account.details || [],
        })),
        egresos: Object.entries(projectedSeguro.egresos).map(([name, account]) => ({
          name,
          total: account.total || 0,
          details: account.details || [],
        })),
      },

      // Projected data (Total - formerly Esperado)
      projectedTotal: {
        ingresos: Object.entries(projectedEsperado.ingresos).map(([name, account]) => ({
          name,
          total: account.total || 0,
          details: account.details || [],
        })),
        egresos: Object.entries(projectedEsperado.egresos).map(([name, account]) => ({
          name,
          total: account.total || 0,
          details: account.details || [],
        })),
      },

      // Actual data
      actuals: {
        ingresos: Object.entries(actuals.ingresos).map(([name, account]) => ({
          name,
          total: account.total || 0,
          details: account.details || [],
        })),
        egresos: Object.entries(actuals.egresos).map(([name, account]) => ({
          name,
          total: account.total || 0,
          details: account.details || [],
        })),
      },

      // Bank accounts
      bankAccounts: banks.map((bank) => ({
        name: bank.name,
        balance: bank.balance,
        color: bank.color,
      })),

      // Summary calculations
      summary: {
        totalIngresosSeguro: Object.values(projectedSeguro.ingresos).reduce((sum, acc) => sum + (acc.total || 0), 0),
        totalEgresosSeguro: Object.values(projectedSeguro.egresos).reduce((sum, acc) => sum + (acc.total || 0), 0),
        totalIngresosTotal: Object.values(projectedEsperado.ingresos).reduce((sum, acc) => sum + (acc.total || 0), 0),
        totalEgresosTotal: Object.values(projectedEsperado.egresos).reduce((sum, acc) => sum + (acc.total || 0), 0),
        totalIngresosActual: Object.values(actuals.ingresos).reduce((sum, acc) => sum + (acc.total || 0), 0),
        totalEgresosActual: Object.values(actuals.egresos).reduce((sum, acc) => sum + (acc.total || 0), 0),
        totalBankBalance: banks.reduce((sum, bank) => sum + bank.balance, 0),
      },
    }

    // Generate PDF content
    const pdfContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>${cashFlowData.title}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; color: #333; }
            .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #00005b; padding-bottom: 20px; }
            .header h1 { color: #00005b; margin: 0; font-size: 24px; }
            .header p { margin: 5px 0; color: #666; }
            .section { margin: 20px 0; }
            .section h2 { color: #00005b; border-bottom: 1px solid #ddd; padding-bottom: 5px; }
            .section h3 { color: #4338ca; margin-top: 20px; }
            .table { width: 100%; border-collapse: collapse; margin: 10px 0; }
            .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            .table th { background-color: #f8f9fa; font-weight: bold; }
            .amount { text-align: right; font-weight: bold; }
            .positive { color: #059669; }
            .negative { color: #dc2626; }
            .summary-box { background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 15px 0; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
            @media print { body { margin: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${cashFlowData.title}</h1>
            <p><strong>Organización:</strong> ${cashFlowData.organization}</p>
            <p><strong>Período:</strong> ${cashFlowData.period}</p>
            <p><strong>Generado:</strong> ${cashFlowData.generatedDate}</p>
          </div>

          <div class="section">
            <h2>Resumen Ejecutivo</h2>
            <div class="summary-box">
              <div class="grid">
                <div>
                  <h4>Proyección Segura</h4>
                  <p>Ingresos: <span class="amount positive">$${cashFlowData.summary.totalIngresosSeguro.toLocaleString()}</span></p>
                  <p>Egresos: <span class="amount negative">$${cashFlowData.summary.totalEgresosSeguro.toLocaleString()}</span></p>
                  <p>Flujo Neto: <span class="amount ${cashFlowData.summary.totalIngresosSeguro - cashFlowData.summary.totalEgresosSeguro >= 0 ? "positive" : "negative"}">$${(cashFlowData.summary.totalIngresosSeguro - cashFlowData.summary.totalEgresosSeguro).toLocaleString()}</span></p>
                </div>
                <div>
                  <h4>Proyección Total</h4>
                  <p>Ingresos: <span class="amount positive">$${cashFlowData.summary.totalIngresosTotal.toLocaleString()}</span></p>
                  <p>Egresos: <span class="amount negative">$${cashFlowData.summary.totalEgresosTotal.toLocaleString()}</span></p>
                  <p>Flujo Neto: <span class="amount ${cashFlowData.summary.totalIngresosTotal - cashFlowData.summary.totalEgresosTotal >= 0 ? "positive" : "negative"}">$${(cashFlowData.summary.totalIngresosTotal - cashFlowData.summary.totalEgresosTotal).toLocaleString()}</span></p>
                </div>
              </div>
              <div style="margin-top: 15px; text-align: center;">
                <p><strong>Saldo Total en Bancos: <span class="amount">$${cashFlowData.summary.totalBankBalance.toLocaleString()}</span></strong></p>
              </div>
            </div>
          </div>

          <div class="section">
            <h2>Proyección Segura</h2>
            <h3>Ingresos</h3>
            <table class="table">
              <thead>
                <tr><th>Cuenta</th><th>Total</th><th>Detalles</th></tr>
              </thead>
              <tbody>
                ${cashFlowData.projectedSeguro.ingresos
                  .map(
                    (account) => `
                  <tr>
                    <td>${account.name}</td>
                    <td class="amount positive">$${account.total.toLocaleString()}</td>
                    <td>${account.details.map((d: any) => `${d.description}: $${d.amount.toLocaleString()}`).join(", ") || "-"}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
            
            <h3>Egresos</h3>
            <table class="table">
              <thead>
                <tr><th>Cuenta</th><th>Total</th><th>Detalles</th></tr>
              </thead>
              <tbody>
                ${cashFlowData.projectedSeguro.egresos
                  .map(
                    (account) => `
                  <tr>
                    <td>${account.name}</td>
                    <td class="amount negative">$${account.total.toLocaleString()}</td>
                    <td>${account.details.map((d: any) => `${d.description}: $${d.amount.toLocaleString()}`).join(", ") || "-"}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <div class="section">
            <h2>Proyección Total</h2>
            <h3>Ingresos</h3>
            <table class="table">
              <thead>
                <tr><th>Cuenta</th><th>Total</th><th>Detalles</th></tr>
              </thead>
              <tbody>
                ${cashFlowData.projectedTotal.ingresos
                  .map(
                    (account) => `
                  <tr>
                    <td>${account.name}</td>
                    <td class="amount positive">$${account.total.toLocaleString()}</td>
                    <td>${account.details.map((d: any) => `${d.description}: $${d.amount.toLocaleString()}`).join(", ") || "-"}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
            
            <h3>Egresos</h3>
            <table class="table">
              <thead>
                <tr><th>Cuenta</th><th>Total</th><th>Detalles</th></tr>
              </thead>
              <tbody>
                ${cashFlowData.projectedTotal.egresos
                  .map(
                    (account) => `
                  <tr>
                    <td>${account.name}</td>
                    <td class="amount negative">$${account.total.toLocaleString()}</td>
                    <td>${account.details.map((d: any) => `${d.description}: $${d.amount.toLocaleString()}`).join(", ") || "-"}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <div class="section">
            <h2>Cuentas Bancarias</h2>
            <table class="table">
              <thead>
                <tr><th>Banco</th><th>Saldo</th></tr>
              </thead>
              <tbody>
                ${cashFlowData.bankAccounts
                  .map(
                    (bank) => `
                  <tr>
                    <td>${bank.name}</td>
                    <td class="amount">$${bank.balance.toLocaleString()}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </body>
        </html>
      `

    // Open PDF in new window
    const printWindow = window.open("", "_blank")
    if (printWindow) {
      printWindow.document.write(pdfContent)
      printWindow.document.close()
      printWindow.focus()

      // Auto-print after content loads
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print()
        }, 500)
      }
    }

    console.log("[v0] PDF export completed successfully")
  } catch (error) {
    console.error("[v0] PDF export failed:", error)
  }
}

// -------------------------------------------
// UI Components
// -------------------------------------------
const PeriodPicker = () => (
  <div className="flex gap-3 items-end">
    <div>
      <Label>{t.month}</Label>
      <Select value={String(period.m)} onValueChange={(v) => setPeriod((p) => ({ ...p, m: Number(v) }))}>
        <SelectTrigger className="w-44 border-[#00005b]/20 focus:border-[#00005b]">
          <SelectValue placeholder={t.selectMonth} />
        </SelectTrigger>
        <SelectContent>
          {MONTHS.map((m, i) => (
            <SelectItem key={m} value={String(i)}>
              {m}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
    <div>
      <Label>{t.year}</Label>
      <Input
        type="number"
        className="w-32 min-w-[8rem] border-[#00005b]/20 focus:border-[#00005b] overflow-hidden text-ellipsis truncate"
        value={period.y}
        onChange={(e) => setPeriod((p) => ({ ...p, y: Number(e.target.value) }))}
      />
    </div>
    <Badge
      variant="secondary"
      className="h-9 flex items-center gap-2 bg-gradient-to-r from-[#00005b]/10 to-[#4c1d95]/10 border-[#00005b]/20"
    >
      <Calendar className="h-4 w-4" /> {MONTHS[period.m]} {period.y}
    </Badge>
    {/* Added save button functionality to cash flow analysis header */}
    <Button
      onClick={saveFinancialData}
      className="h-9 px-4 bg-gradient-to-r from-[#00005b] to-[#4c1d95] hover:from-[#00005b]/90 hover:to-[#4c1d95]/90 text-white"
    >
      <Save className="h-4 w-4 mr-2" />
      Guardar
    </Button>
  </div>
)

const KPI = ({ icon: Icon, label, value, hint, tone = "" }) => {
  return (
    <Card
      className={`rounded-2xl shadow-sm border border-[#00005b]/10 bg-gradient-to-br from-white to-blue-50/30 ${tone}`}
    >
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm text-slate-600">{label}</div>
          {Icon && <Icon className="h-5 w-5 text-[#00005b]" />}
        </div>
        <div className="mt-2 text-2xl font-semibold text-[#00005b]">{value}</div>
        {hint && <div className="text-xs mt-1 text-slate-500">{hint}</div>}
      </CardContent>
    </Card>
  )
}

const handleCellEdit = (detailId, field, value) => {
  setEditingDetails((prev) => ({
    ...prev,
    [detailId]: {
      ...prev[detailId],
      [field]: value,
    },
  }))
  setHasUnsavedChanges(true)
}

const saveAllChanges = () => {
  if (!selectedAccount) return

  const dataMap = {
    seguro: projectedSeguro,
    esperado: projectedEsperado,
    actuals: actuals,
  }
  const setterMap = {
    seguro: setProjectedSeguro,
    esperado: setProjectedEsperado,
    actuals: setActuals,
  }

  const currentSetter = setterMap[selectedAccount.dataType]

  Object.entries(editingDetails).forEach(([detailId, changes]) => {
    Object.entries(changes).forEach(([field, value]) => {
      if (field === "amountStr") {
        // Convertimos el string a número SOLO al guardar
        const raw = String(value).replace(/,/g, ".").trim()
        const parsed = raw === "" ? Number.NaN : Number.parseFloat(raw)
        const num = Number.isFinite(parsed) ? parsed : 0

        updateAccountDetail(
          currentSetter,
          selectedAccount.category,
          selectedAccount.accountName,
          detailId,
          "amount", // guardamos en el campo numérico real
          num,
        )
      } else {
        updateAccountDetail(
          currentSetter,
          selectedAccount.category,
          selectedAccount.accountName,
          detailId,
          field,
          value,
        )
      }
    })
  })

  setEditingDetails({})
  setHasUnsavedChanges(false)

  // You could add a toast notification here if desired
}

const addNewRow = () => {
  if (!selectedAccount) return

  const dataMap = {
    seguro: projectedSeguro,
    esperado: projectedEsperado,
    actuals: actuals,
  }
  const setterMap = {
    seguro: setProjectedSeguro,
    esperado: setProjectedEsperado,
    actuals: setActuals,
  }

  const currentSetter = setterMap[selectedAccount.dataType]

  addAccountDetail(currentSetter, selectedAccount.category, selectedAccount.accountName, "Nueva descripción", 0)
}

const AccountDetailRow = ({ detail, onUpdate, onRemove }) => {
  const [isEditing, setIsEditing] = useState(false)
  const [editDescription, setEditDescription] = useState(detail.description)
  const [editAmount, setEditAmount] = useState(detail.amount)

  const handleSave = () => {
    onUpdate(detail.id, "description", editDescription)
    onUpdate(detail.id, "amount", editAmount)
    setIsEditing(false)
  }

  const handleCancel = () => {
    setEditDescription(detail.description)
    setEditAmount(detail.amount)
    setIsEditing(false)
  }

  if (isEditing) {
    return (
      <div className="flex items-center gap-2 p-2 bg-muted/50 rounded">
        <Input
          value={editDescription}
          onChange={(e) => setEditDescription(e.target.value)}
          placeholder="Descripción del detalle"
          className="flex-1 min-w-0 overflow-hidden text-ellipsis truncate"
        />
        <Input
          type="number"
          value={editAmount}
          onChange={(e) => setEditAmount(Number(e.target.value))}
          placeholder="0"
          className="w-32 min-w-[8rem] overflow-hidden text-ellipsis truncate"
        />
        <Button size="sm" onClick={handleSave}>
          Guardar
        </Button>
        <Button size="sm" variant="outline" onClick={handleCancel}>
          Cancelar
        </Button>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between p-2 bg-muted/30 rounded group">
      <div className="flex-1">
        <span className="text-sm">{detail.description}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{CURRENCY(detail.amount)}</span>
        <Button
          size="sm"
          variant="ghost"
          className="opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => setIsEditing(true)}
        >
          <Edit3 className="h-3 w-3" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive"
          onClick={() => onRemove(detail.id)}
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </div>
  )
}

const AccountsTable = ({ title, colorBar, list, values, onChange, side, dataType }) => {
  const renderAccountSection = (
    title: string,
    accountList: string[],
    values: any,
    onChange: { setter: any },
    category: string,
    dataType: string,
  ) => (
    <div className="space-y-4">
      <h4 className="font-medium text-sm">{title}</h4>
      <div className="space-y-2">
        {accountList.map((accountName) => {
          const account = values[category][accountName]
          const accountTotal = account ? calculateAccountTotal(account) : 0
          const hasDetails = account?.details && account.details.length > 0

          return (
            <div key={accountName} className="border rounded-lg p-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-1 h-auto"
                  onClick={() => openAccountModal(dataType, category, accountName)}
                  title="Ver detalles"
                >
                  <Eye className="h-4 w-4" />
                </Button>
                <Label
                  className="flex-1 truncate cursor-pointer"
                  title={accountName}
                  onClick={() => openAccountModal(dataType, category, accountName)}
                >
                  {accountName}
                  {hasDetails && (
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {account.details.length} detalles
                    </Badge>
                  )}
                </Label>
                <div className="text-sm font-medium w-24 text-right px-3 py-2 bg-muted/50 rounded border">
                  {CURRENCY(accountTotal)}
                </div>
              </div>
            </div>
          )
        })}
        <Button
          variant="outline"
          size="sm"
          onClick={() => addAccount(onChange.setter, category)}
          className="w-full gap-2"
        >
          <Plus className="h-4 w-4" />
          Agregar cuenta
        </Button>
      </div>
    </div>
  )

  return (
    <Card className="rounded-2xl border border-[#00005b]/10 bg-gradient-to-br from-white to-blue-50/30">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="h-4 w-1.5 rounded-lg bg-gradient-to-b from-[#00005b] to-[#4338ca]"
              style={{ backgroundColor: colorBar }}
            />
            <h3 className="font-semibold text-[#00005b]">{title}</h3>
          </div>
          {side}
        </div>
        <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {renderAccountSection("ingresos", list.ingresos, values, onChange, "ingresos", dataType)}
          {renderAccountSection("egresos", list.egresos, values, onChange, "egresos", dataType)}
        </div>
      </CardContent>
    </Card>
  )
}

const LegendPill = ({ color, text }) => (
  <div className="flex items-center gap-2 text-xs">
    <div className="h-3 w-3 rounded" style={{ backgroundColor: color }} />
    <span>{text}</span>
  </div>
)

const QuickCompare = () => (
  <Card className="rounded-2xl">
    <CardContent className="p-4">
      <div className="font-semibold mb-3">Comparativo rápido</div>

      <div className="grid grid-cols-2 gap-6 text-sm">
        {/* Proyectado */}
        <div>
          <div className="font-medium mb-2">Proyectado (algebraico)</div>
          <div className="flex justify-between">
            <span>Ingresos</span>
            <span>{CURRENCY(proyectadoIngresos)}</span>
          </div>
          <div className="flex justify-between">
            <span>Egresos</span>
            <span>{CURRENCY(proyectadoEgresos)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Flujo Neto</span>
            <span>{CURRENCY(flujoNetoProyectado)}</span>
          </div>
        </div>

        {/* Real + % */}
        <div>
          <div className="font-medium mb-2">Real</div>

          <div className="flex items-center justify-between">
            <span>Ingresos</span>
            <div className="flex items-center gap-2">
              <DeltaBadge projected={proyectadoIngresos} real={actualsTotal.ingresos} />
              <span>{CURRENCY(actualsTotal.ingresos)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span>Egresos</span>
            <div className="flex items-center gap-2">
              <DeltaBadge projected={proyectadoEgresos} real={actualsTotal.egresos} />
              <span>{CURRENCY(actualsTotal.egresos)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between font-semibold">
            <span>Flujo Neto</span>
            <div className="flex items-center gap-2">
              <DeltaBadge projected={flujoNetoProyectado} real={flujoNetoReal} />
              <span>{CURRENCY(flujoNetoReal)}</span>
            </div>
          </div>
        </div>
      </div>
    </CardContent>
  </Card>
)

const ProjectedChart = () => (
  <Card className="rounded-2xl">
    <CardContent className="p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="font-semibold">Gráfico – Proyectado (Seguro vs Total)</div>
        <div className="flex gap-3">
          <LegendPill color={COLORS.seguro} text="Seguro" />
          <LegendPill color={COLORS.esperado} text="Total" />
        </div>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartProjected} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(v) => CURRENCY(v)} />
            <RTooltip
              formatter={(value, name) => [CURRENCY(Number(value || 0)), name]}
              labelFormatter={(label) => `${label}`}
            />
            <Bar dataKey="Seguro" fill={COLORS.seguro} radius={[6, 6, 0, 0]} />
            <Bar dataKey="Total" fill={COLORS.esperado} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </CardContent>
  </Card>
)

const EsperadoChart = () => (
  <Card className="rounded-2xl">
    <CardContent className="p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="font-semibold">Gráfico – Proyectado (Total)</div>
        <div className="flex gap-3">
          <LegendPill color={COLORS.esperado} text="Total" />
        </div>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartTotal} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(v) => CURRENCY(v)} />
            <RTooltip
              formatter={(value, name) => [CURRENCY(Number(value || 0)), name]}
              labelFormatter={(label) => `${label}`}
            />
            <Bar dataKey="Total" fill={COLORS.esperado} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </CardContent>
  </Card>
)

const TotalesEsperadoCard = () => {
  const ingresos = esperadoTotal.ingresos
  const egresos = esperadoTotal.egresos
  const flujo = ingresos - egresos

  return (
    <Card className="rounded-2xl">
      <CardContent className="p-4">
        <div className="font-semibold mb-2">Detalle Totales</div>
        <div className="grid grid-cols-1 gap-3 text-sm">
          <div className="space-y-1">
            <div className="font-medium">Esperado</div>
            <div className="flex justify-between">
              <span>Ingresos</span>
              <span>{CURRENCY(ingresos)}</span>
            </div>
            <div className="flex justify-between">
              <span>Egresos</span>
              <span>{CURRENCY(egresos)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Flujo Neto</span>
              <span>{CURRENCY(flujo)}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const ActualsChart = () => (
  <Card className="rounded-2xl">
    <CardContent className="p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="font-semibold">Gráfico – Reales</div>
        <div className="flex gap-3">
          <LegendPill color={COLORS.real} text="Real" />
        </div>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartActuals} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(value) => CURRENCY(value)} />
            <RTooltip
              formatter={(value, name) => [CURRENCY(Number(value || 0)), name]}
              labelFormatter={(label) => `${label}`}
            />
            <Bar dataKey="Real" fill={COLORS.real} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </CardContent>
  </Card>
)

const OfflineModeToggle = () => (
  <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
    {isOfflineMode ? <WifiOff className="h-4 w-4 text-orange-500" /> : <Wifi className="h-4 w-4 text-green-500" />}
    <span className="text-sm font-medium">{isOfflineMode ? "Modo Offline" : "Modo Online"}</span>
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        setIsOfflineMode(!isOfflineMode)
        if (!isOfflineMode) {
          // Switching to offline mode
          setOrganizationId("offline-org")
          setIsLoading(false)
          setError(null)
        } else {
          // Switching to online mode
          setOrganizationId(null)
          if (user) {
            loadUserOrganization()
          }
        }
      }}
    >
      {isOfflineMode ? "Conectar" : "Desconectar"}
    </Button>
  </div>
)

const hasRealData = useMemo(() => {
  // Verificar si el usuario ha ingresado manualmente datos reales
  const hasRealIngresos = Object.values(actuals.ingresos).some((account) => {
    // Si tiene detalles con montos > 0
    if (account.details && account.details.length > 0) {
      return account.details.some((detail) => detail.amount > 0)
    }
    // O si el total es > 0 (ingresado manualmente)
    return account.total > 0
  })

  const hasRealEgresos = Object.values(actuals.egresos).some((account) => {
    // Si tiene detalles con montos > 0
    if (account.details && account.details.length > 0) {
      return account.details.some((detail) => detail.amount > 0)
    }
    // O si el total es > 0 (ingresado manualmente)
    return account.total > 0
  })

  return hasRealIngresos || hasRealEgresos
}, [actuals])

return (
    <TooltipProvider>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8">
        <main className="mx-auto max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-4xl font-bold tracking-tight bg-gradient-to-r from-[#00005b] to-[#4338ca] bg-clip-text text-transparent">
                {locale === "es" ? "Análisis de Flujo de Caja" : "Cash Flow Analysis"}
              </h1>
              <p className="text-sm md:text-base text-slate-600">
                {locale === "es"
                  ? "Proyecciones de flujo de caja con escenarios seguros y esperados. Seguimiento de reales vs proyectado con análisis detallado."
                  : "Cash flow projections with secure and expected scenarios. Real vs projected tracking with detailed analysis."}
              </p>
              {/* Aquí van los recuadros de Mes y Año */}
              <PeriodPicker />
            </div>
            <div className="flex items-center gap-2">
              <OfflineModeToggle />

              {isOfflineMode && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Trabajando en modo offline. Los datos se guardan localmente y no se sincronizan con la base de
                    datos.
                  </AlertDescription>
                </Alert>
              )}

              {isSaving && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.saving}
                </div>
              )}
              {!isSaving && !hasUnsavedChanges && (
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <CheckCircle className="h-4 w-4" />
                  {t.saved}
                </div>
              )}

              <Button
                onClick={() => setShowImportDialog(true)}
                variant="outline"
                size="sm"
                className="border-[#00005b]/20 hover:bg-[#00005b]/5 text-[#00005b]"
              >
                <Upload className="w-4 h-4 mr-2" />
                {t.importExcel}
              </Button>

              {/* Hidden file input for Excel import */}
              <input
                id="excel-import"
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportExcel}
                className="hidden"
              />
            </div>
          </div>

          {connectionStatus.circuitBreakerOpen && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                  <span className="text-red-700 font-medium">Auto-guardado deshabilitado temporalmente</span>
                </div>
                <button
                  onClick={handleResetCircuitBreakerWithAutoSave}
                  className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 transition-colors"
                  disabled={connectionLoading}
                >
                  {connectionLoading ? "Reintentando..." : "Reintentar"}
                </button>
              </div>
              <p className="text-red-600 text-sm mt-1">
                Se detectaron errores en la base de datos. Ejecute el script "20-final-category-column-fix.sql" y luego
                haga clic en "Reintentar".
              </p>
            </div>
          )}

          {/* Import Status Alert */}
          {importStatus.show && (
            <Alert
              className={`${
                importStatus.type === "success"
                  ? "border-green-200 bg-green-50"
                  : importStatus.type === "error"
                    ? "border-red-200 bg-red-50"
                    : "border-blue-200 bg-blue-50"
              }`}
            >
              <AlertCircle
                className={`h-4 w-4 ${
                  importStatus.type === "success"
                    ? "text-green-600"
                    : importStatus.type === "error"
                      ? "text-red-600"
                      : "text-blue-600"
                }`}
              />
              <AlertDescription
                className={
                  importStatus.type === "success"
                    ? "text-green-800"
                    : importStatus.type === "error"
                      ? "text-red-800"
                      : "text-blue-800"
                }
              >
                {importStatus.message}
              </AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader>
              <CardTitle>{locale === "es" ? "Exportar a PDF" : "Export to PDF"}</CardTitle>
              <CardDescription>
                {locale === "es"
                  ? "Generar reporte completo del análisis de flujo de caja"
                  : "Generate cash flow analysis report"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={exportPDF} className="w-full">
                <Download className="mr-2 h-4 w-4" />
                {locale === "es" ? "Descargar PDF" : "Download PDF"}
              </Button>
            </CardContent>
          </Card>

          {/* Summary Cards */}

          <div className="grid grid-cols-1 md:grid-cols-6 gap-4 mb-6">
            {/* Tarjetas KPI dinámicas según pestaña activa */}
            {(() => {
              // Determinar qué datos mostrar según la pestaña activa
              let currentData: any = {}
              let currentLabel = ""

              switch (activeTab) {
                case "projectedSeguro":
                  currentData = {
                    ingresos: seguroTotal.ingresos,
                    egresos: seguroTotal.egresos,
                    netFlow: seguroTotal.ingresos - seguroTotal.egresos,
                  }
                  currentLabel = "Proyectado"
                  break
                case "projectedEsperado":
                  currentData = {
                    ingresos: proyectadoIngresos,
                    egresos: proyectadoEgresos,
                    netFlow: flujoNetoProyectado,
                  }
                  currentLabel = "Proyectado Total"
                  break
                case "actuals":
                default:
                  currentData = {
                    ingresos: actualsTotal.ingresos,
                    egresos: actualsTotal.egresos,
                    netFlow: flujoNetoReal,
                  }
                  currentLabel = "Real"
                  break
              }

              const cumulativeBalance = totalBankBalances + currentData.netFlow

              return (
                <>
                  {/* Tarjeta de Saldos Bancarios (siempre visible) */}
                  <KPI
                    icon={Building2}
                    label={locale === "es" ? "Saldos en Bancos" : "Bank Balances"}
                    value={CURRENCY(totalBankBalances)}
                    hint={locale === "es" ? "Total en cuentas" : "Total in accounts"}
                    tone={totalBankBalances >= 0 ? "text-green-600" : "text-red-600"}
                  />

                  {/* Tarjetas dinámicas según pestaña */}
                  <KPI icon={Receipt} label={t.income} value={CURRENCY(currentData.ingresos)} hint={currentLabel} />

                  <KPI
                    icon={TrendingUp}
                    label={t.expenses}
                    value={CURRENCY(currentData.egresos)}
                    hint={currentLabel}
                    tone="text-red-600"
                  />

                  <KPI
                    icon={Banknote}
                    label={t.netFlow}
                    value={CURRENCY(currentData.netFlow)}
                    hint={currentData.netFlow >= 0 ? `${currentLabel} Positivo` : `${currentLabel} Negativo`}
                    tone={currentData.netFlow >= 0 ? "text-green-600" : "text-red-600"}
                  />

                  <KPI
                    label={t.cumulativeBalance}
                    value={CURRENCY(cumulativeBalance)}
                    hint={`${currentLabel} + Bancos`}
                    tone={cumulativeBalance >= 0 ? "text-green-600" : "text-red-600"}
                  />
                </>
              )
            })()}
          </div>

          {/* Main Content Tabs */}
          <Tabs defaultValue="projectedSeguro" className="w-full" onValueChange={setActiveTab} value={activeTab}>
            <TabsList className="grid w-full grid-cols-4 bg-gradient-to-r from-[#00005b]/5 to-[#4c1d95]/5 border border-[#00005b]/10">
              <TabsTrigger
                value="projectedSeguro"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#00005b] data-[state=active]:to-[#4c1d95] data-[state=active]:text-white"
              >
                {t.projectedSecure}
              </TabsTrigger>
              <TabsTrigger
                value="projectedEsperado"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#00005b] data-[state=active]:to-[#4c1d95] data-[state=active]:text-white"
              >
                {t.projectedExpected}
              </TabsTrigger>
              <TabsTrigger
                value="actuals"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#00005b] data-[state=active]:to-[#4c1d95] data-[state=active]:text-white"
              >
                {t.actual}
              </TabsTrigger>
              <TabsTrigger
                value="banks"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#00005b] data-[state=active]:to-[#4c1d95] data-[state=active]:text-white"
              >
                {t.bankBalances}
              </TabsTrigger>
            </TabsList>

            {/* GREEN */}
            <TabsContent value="projectedSeguro" className="space-y-6">
              <div className="grid grid-cols-1 gap-6">
                <AccountsTable
                  title="Proyectado – SEGURO"
                  colorBar={COLORS.seguro}
                  list={{ ingresos: ingresosList, egresos: egresosList }}
                  values={projectedSeguro}
                  onChange={{ setter: setProjectedSeguro }}
                  dataType="seguro"
                  side={
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        Valores de alta probabilidad (casi ciertos). Haz clic en las flechas para agregar detalles.
                      </TooltipContent>
                    </Tooltip>
                  }
                />
                <AccountsTable
                  title="Proyectado – ESPERADO"
                  colorBar={COLORS.esperado}
                  list={{ ingresos: ingresosList, egresos: egresosList }}
                  values={projectedEsperado}
                  onChange={{ setter: setProjectedEsperado }}
                  dataType="esperado"
                  side={
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        Valores probables (con incertidumbre). Haz clic en las flechas para agregar detalles.
                      </TooltipContent>
                    </Tooltip>
                  }
                />
              </div>

              {/* Legends per-graph only */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ProjectedChart />
                <Card className="rounded-2xl">
                  <CardContent className="p-4">
                    <div className="font-semibold mb-2">Detalle Totales</div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="space-y-1">
                        <div className="font-medium">Seguro</div>
                        <div className="flex justify-between">
                          <span>Ingresos</span>
                          <span>{CURRENCY(seguroTotal.ingresos)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Egresos</span>
                          <span>{CURRENCY(seguroTotal.egresos)}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span>Flujo Neto</span>
                          <span>{CURRENCY(seguroTotal.ingresos - seguroTotal.egresos)}</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="font-medium">Esperado</div>
                        <div className="flex justify-between">
                          <span>Ingresos</span>
                          <span>{CURRENCY(esperadoTotal.ingresos)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Egresos</span>
                          <span>{CURRENCY(esperadoTotal.egresos)}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span>Flujo Neto</span>
                          <span>{CURRENCY(esperadoTotal.ingresos - esperadoTotal.egresos)}</span>
                        </div>
                      </div>
                    </div>
                    {/* Totales (Seguro + Esperado) */}
                    <div className="mt-3 p-3 rounded-xl border">
                      <div className="text-sm font-medium">Totales (Seguro + Esperado)</div>
                      <div className="mt-1 grid grid-cols-2 gap-3 text-sm">
                        <div className="flex justify-between">
                          <span>Ingresos</span>
                          <span>{CURRENCY(proyectadoIngresos)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Egresos</span>
                          <span>{CURRENCY(proyectadoEgresos)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 p-3 rounded-xl bg-emerald-50 border text-emerald-900">
                      <div className="text-sm">Flujo Neto Total Proyectado (algebraico)</div>
                      <div className="text-xl font-semibold">{CURRENCY(flujoNetoProyectado)}</div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Add accounts */}
            </TabsContent>

            {/* YELLOW */}

            <TabsContent value="projectedEsperado" className="space-y-6">
              <div className="grid grid-cols-1 gap-6">
                <AccountsTable
                  title="Proyectado – TOTAL"
                  colorBar={COLORS.esperado}
                  list={{ ingresos: ingresosList, egresos: egresosList }}
                  values={combinedProjectedData}
                  onChange={{
                    setter: (newData: CategoryData) => {
                      // Cuando se edita el TOTAL, actualizar solo la parte ESPERADO
                      setProjectedEsperado((prev) => {
                        const updated = { ...prev }

                        // Actualizar ingresos
                        Object.keys(newData.ingresos).forEach((accountName) => {
                          const newTotal = newData.ingresos[accountName].total
                          const seguroTotal = projectedSeguro.ingresos[accountName]?.total || 0
                          const esperadoTotal = newTotal - seguroTotal

                          if (!updated.ingresos[accountName]) {
                            updated.ingresos[accountName] = { total: 0, details: [] }
                          }
                          updated.ingresos[accountName].total = Math.max(0, esperadoTotal)
                        })

                        // Actualizar egresos
                        Object.keys(newData.egresos).forEach((accountName) => {
                          const newTotal = newData.egresos[accountName].total
                          const seguroTotal = projectedSeguro.egresos[accountName]?.total || 0
                          const esperadoTotal = newTotal - seguroTotal

                          if (!updated.egresos[accountName]) {
                            updated.egresos[accountName] = { total: 0, details: [] }
                          }
                          updated.egresos[accountName].total = Math.max(0, esperadoTotal)
                        })

                        return updated
                      })
                    },
                  }}
                  dataType="esperado"
                  side={
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        Total = Seguro + Esperado. Editar aquí afecta solo la parte Esperado.
                      </TooltipContent>
                    </Tooltip>
                  }
                />
              </div>

              {/* Gráfico + Totales (Esperado) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <EsperadoChart />
                <TotalesEsperadoCard />
              </div>

              {/* Add accounts */}
            </TabsContent>

            {/* YELLOW */}
            <TabsContent value="actuals" className="space-y-6">
              <AccountsTable
                title="Reales del Mes (Sección Amarilla)"
                colorBar={COLORS.real}
                list={{ ingresos: ingresosList, egresos: egresosList }}
                values={actuals}
                onChange={{ setter: setActuals }}
                dataType="actuals"
              />

              {/* Gráfico de Reales */}
              <ActualsChart />

              {/* Comparativo rápido contra proyectado */}
              <QuickCompare />
            </TabsContent>

            {/* Banks */}
            <TabsContent value="banks" className="space-y-6">
              <Card className="rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold">{t.bankBalances}</div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 bg-transparent border-[#00005b]/20 hover:bg-[#00005b]/5"
                        onClick={addBank}
                      >
                        <Plus className="h-4 w-4" /> Banco
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                    <div className="col-span-1 md:col-span-1 h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieBanks.map((item) => ({
                              ...item,
                              name: item.name === "Venta" ? "Gastos de ventas" : item.name,
                            }))}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={50}
                            outerRadius={80}
                            label={({ name, value, pct }) => {
                              if (value <= 0) return ""
                              const shortName = name.length > 12 ? name.substring(0, 12) + "..." : name
                              return pct > 10 ? `${shortName}` : ""
                            }}
                            labelLine={false}
                          >
                            {pieBanks.map((entry, i) => (
                              <Cell key={i} fill={banks[i]?.color || COLORS.bancos[i % COLORS.bancos.length]} />
                            ))}
                          </Pie>
                          <RTooltip
                            formatter={(value, name) => [CURRENCY(Number(value || 0)), name]}
                            contentStyle={{
                              backgroundColor: "white",
                              border: "1px solid #e2e8f0",
                              borderRadius: "8px",
                              fontSize: "12px",
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {banks.map((b, i) => (
                        <div key={i} className="flex items-center gap-2 p-2 rounded-lg border border-[#00005b]/10">
                          <div className="flex flex-col gap-1 relative">
                            <button
                              onClick={() => setColorPickerOpen(colorPickerOpen === i ? null : i)}
                              className="w-8 h-8 rounded border border-[#00005b]/20 cursor-pointer shadow-sm hover:shadow-md transition-shadow"
                              style={{ backgroundColor: b.color }}
                              title="Seleccionar color"
                            />
                            {colorPickerOpen === i && (
                              <>
                                <div className="fixed inset-0 z-40" onClick={() => setColorPickerOpen(null)} />
                                <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-lg shadow-2xl border border-[#00005b]/20">
                                  <Chrome
                                    color={b.color}
                                    onChange={(color) => {
                                      console.log("[v0] Color picker onChange:", color)
                                      // Handle both hex and rgba formats
                                      let newColor
                                      if (color.hexa) {
                                        newColor = color.hexa
                                      } else if (color.hex) {
                                        newColor = color.hex
                                      } else if (color.rgba) {
                                        newColor = `rgba(${color.rgba.r}, ${color.rgba.g}, ${color.rgba.b}, ${color.rgba.a})`
                                      } else {
                                        newColor = b.color // fallback
                                      }
                                      console.log("[v0] Setting new color:", newColor)
                                      updateBank(i, "color", newColor)
                                    }}
                                    disableAlpha={false}
                                    style={{
                                      boxShadow: "none",
                                      border: "none",
                                    }}
                                  />
                                  <div className="p-2 border-t border-[#00005b]/10">
                                    <button
                                      onClick={() => setColorPickerOpen(null)}
                                      className="w-full px-3 py-1 text-xs bg-[#00005b] text-white rounded hover:bg-[#00005b]/90 transition-colors"
                                    >
                                      {t.done || "Listo"}
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                            <div className="w-8 h-2 rounded" style={{ backgroundColor: b.color }} />
                          </div>
                          <div className="flex-1 space-y-1 min-w-0">
                            <Input
                              className="text-sm border-[#00005b]/20 focus:border-[#00005b] min-w-0 overflow-hidden text-ellipsis truncate"
                              value={b.name}
                              onChange={(e) => updateBank(i, "name", e.target.value)}
                              placeholder="Nombre del banco"
                            />
                            <Input
                              type="number"
                              inputMode="decimal"
                              placeholder="0"
                              className="text-sm border-[#00005b]/20 focus:border-[#00005b] min-w-0 overflow-hidden text-ellipsis truncate"
                              value={b.balance || ""}
                              onChange={(e) => updateBank(i, "balance", Number(e.target.value) || 0)}
                            />
                          </div>
                          {banks.length > 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setBanks(banks.filter((_, idx) => idx !== i))}
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <Dialog open={selectedAccount !== null} onOpenChange={(open) => !open && closeAccountModal()}>
            <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
              <DialogHeader className="flex-shrink-0">
                <DialogTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  <span className="truncate">
                    {t.accountDetails} {selectedAccount?.accountName}
                  </span>
                </DialogTitle>
                <DialogDescription>
                  {selectedAccount?.dataType === "seguro" && t.projectedSecure}
                  {selectedAccount?.dataType === "esperado" && t.projectedExpected}
                  {selectedAccount?.dataType === "actuals" && t.actual}
                  {" · "}
                  {selectedAccount?.category === "ingresos" ? t.income : t.expenses}
                </DialogDescription>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto">
                {selectedAccount &&
                  (() => {
                    const dataMap = {
                      seguro: projectedSeguro,
                      esperado: projectedEsperado,
                      actuals: actuals,
                    }
                    const setterMap = {
                      seguro: setProjectedSeguro,
                      esperado: setProjectedEsperado,
                      actuals: setActuals,
                    }

                    const currentSetter = setterMap[selectedAccount.dataType]
                    const account = (dataMap[selectedAccount.dataType]?.[selectedAccount.category]?.[
                      selectedAccount.accountName
                    ] as AccountData[keyof AccountData]) || {
                      total: 0,
                      details: [],
                    }
                    const accountTotal = calculateAccountTotal(account)

                    return (
                      <div className="space-y-6 p-1">
                        <div className="flex flex-col sm:flex-row gap-4 items-start">
                          <Card className="flex-1">
                            <CardContent className="p-6">
                              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                                <div>
                                  <span className="text-lg font-medium text-slate-700">{t.calculatedTotal}:</span>
                                  <div className="text-sm text-muted-foreground">
                                    {t.basedOnDetails.replace("{count}", account.details.length.toString())}
                                  </div>
                                </div>
                                <span className="text-3xl font-bold text-[#00005b]">{CURRENCY(accountTotal)}</span>
                              </div>
                            </CardContent>
                          </Card>

                          <div className="flex flex-row sm:flex-col gap-2">
                            <Button
                              onClick={addNewRow}
                              size="sm"
                              variant="outline"
                              className="gap-2 bg-transparent border-[#00005b]/20 hover:bg-[#00005b]/5"
                            >
                              <Plus className="h-4 w-4" />
                              {t.addRow}
                            </Button>
                            {hasUnsavedChanges && (
                              <Button
                                onClick={saveAllChanges}
                                size="sm"
                                className="gap-2 bg-gradient-to-r from-[#00005b] to-[#4c1d95] hover:from-[#00005b]/90 hover:to-[#4c1d95]/90"
                              >
                                <Save className="h-4 w-4" />
                                {t.saveChanges}
                              </Button>
                            )}
                          </div>
                        </div>

                        <Card className="overflow-hidden">
                          <CardContent className="p-0">
                            {account.details.length === 0 ? (
                              <div className="text-center py-16 px-6 text-muted-foreground">
                                <Eye className="h-16 w-16 mx-auto mb-4 opacity-30" />
                                <p className="text-xl mb-2 font-medium">{t.noDetailsAdded}</p>
                                <p className="text-sm mb-6 max-w-md mx-auto">{t.clickAddRow}</p>
                                <Button
                                  onClick={addNewRow}
                                  variant="outline"
                                  className="gap-2 bg-transparent border-[#00005b]/20 hover:bg-[#00005b]/5"
                                >
                                  <Plus className="h-4 w-4" />
                                  {t.addFirstRow}
                                </Button>
                              </div>
                            ) : (
                              <div className="overflow-x-auto">
                                <table className="w-full">
                                  <thead>
                                    <tr className="border-b bg-gradient-to-r from-slate-50 to-slate-100">
                                      <th className="text-left p-4 font-semibold text-sm w-16 text-slate-600">#</th>
                                      <th className="text-left p-4 font-semibold text-sm text-slate-600 min-w-[300px]">
                                        Descripción
                                      </th>
                                      <th className="text-right p-4 font-semibold text-sm text-slate-600 min-w-[150px]">
                                        Monto
                                      </th>
                                      <th className="text-center p-4 font-semibold text-sm w-24 text-slate-600">
                                        Acciones
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {account.details.map((detail, index) => {
                                      const editingDetail = editingDetails[detail.id] || {}
                                      const hasChanges = editingDetails[detail.id] !== undefined

                                      const currentDescription =
                                        editingDetail.description !== undefined
                                          ? editingDetail.description
                                          : detail.description

                                      const currentAmountStr =
                                        editingDetail.amountStr !== undefined
                                          ? editingDetail.amountStr
                                          : (detail.amount ?? 0).toString()

                                      return (
                                        <tr
                                          key={detail.id}
                                          className={`border-b hover:bg-slate-50/50 transition-colors ${
                                            hasChanges ? "bg-blue-50/50" : ""
                                          }`}
                                        >
                                          <td className="p-4 text-sm text-slate-500 font-mono bg-slate-50/30">
                                            {index + 1}
                                          </td>
                                          <td className="p-2">
                                            <Input
                                              value={currentDescription}
                                              onChange={(e) => handleCellEdit(detail.id, "description", e.target.value)}
                                              className={`border-0 bg-transparent focus:bg-white focus:border-2 focus:border-blue-400 transition-all ${
                                                hasChanges ? "bg-blue-50/50" : ""
                                              }`}
                                              placeholder="Descripción del detalle..."
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                  e.preventDefault()
                                                  const nextInput = e.currentTarget
                                                    .closest("tr")
                                                    ?.nextElementSibling?.querySelector("input")
                                                  if (nextInput) {
                                                    nextInput.focus()
                                                  }
                                                }
                                              }}
                                            />
                                          </td>
                                          <td className="p-2">
                                            <Input
                                              type="text"
                                              inputMode="decimal"
                                              value={currentAmountStr}
                                              onChange={(e) => handleCellEdit(detail.id, "amountStr", e.target.value)}
                                              className={`border-0 bg-transparent focus:bg-white focus:border-2 focus:border-blue-400 transition-all text-right font-mono ${
                                                hasChanges ? "bg-blue-50/50" : ""
                                              }`}
                                              placeholder="0.00"
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                  e.preventDefault()
                                                  const nextInput = e.currentTarget
                                                    .closest("tr")
                                                    ?.nextElementSibling?.querySelector("input")
                                                  if (nextInput) {
                                                    nextInput.focus()
                                                  } else if (hasUnsavedChanges) {
                                                    saveAllChanges()
                                                  }
                                                }
                                              }}
                                            />
                                          </td>
                                          <td className="p-4 text-center">
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                              onClick={() => {
                                                removeAccountDetail(
                                                  currentSetter,
                                                  selectedAccount.category,
                                                  selectedAccount.accountName,
                                                  detail.id,
                                                )
                                                setEditingDetails((prev) => {
                                                  const newState = { ...prev }
                                                  delete newState[detail.id]
                                                  return newState
                                                })
                                              }}
                                              title="Eliminar fila"
                                            >
                                              <Trash2 className="h-4 w-4" />
                                            </Button>
                                          </td>
                                        </tr>
                                      )
                                    })}
                                  </tbody>
                                  <tfoot>
                                    <tr className="border-t-2 bg-gradient-to-r from-slate-100 to-slate-200">
                                      <td className="p-4 font-semibold text-slate-700">Total:</td>
                                      <td className="p-4"></td>
                                      <td className="p-4 text-right font-bold text-xl text-[#00005b] font-mono">
                                        {CURRENCY(accountTotal)}
                                      </td>
                                      <td className="p-4"></td>
                                    </tr>
                                  </tfoot>
                                </table>
                              </div>
                            )}
                          </CardContent>
                        </Card>

                        {hasUnsavedChanges && (
                          <div className="flex items-center justify-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                            <AlertCircle className="h-5 w-5 text-amber-600" />
                            <span className="text-sm font-medium text-amber-800">{t.unsavedChanges}</span>
                          </div>
                        )}
                      </div>
                    )
                  })()}
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{t.importExcel}</DialogTitle>
                <DialogDescription>
                  {locale === "es"
                    ? "Selecciona el tipo de datos y el período de destino para la importación."
                    : "Select the data type and target period for import."}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {/* Fixed header text to show "Proyectado - TOTAL" */}
                <h3 className="text-lg font-semibold text-[#00005b]">{t.proyectadoTotal}</h3>
                <div>
                  <Label>{locale === "es" ? "Tipo de datos" : "Data type"}</Label>
                  <Select value={importSection} onValueChange={(value: any) => setImportSection(value)}>
                    <SelectTrigger className="border-[#00005b]/20 focus:border-[#00005b]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="projectedSeguro">{t.projectedSecure}</SelectItem>
                      <SelectItem value="projectedEsperado">{t.projectedExpected}</SelectItem>
                      <SelectItem value="actuals">{t.actual}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>{locale === "es" ? "Mes de destino" : "Target month"}</Label>
                    <Select
                      value={String(importPeriod.m)}
                      onValueChange={(v) => setImportPeriod((p) => ({ ...p, m: Number(v) }))}
                    >
                      <SelectTrigger className="border-[#00005b]/20 focus:border-[#00005b]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MONTHS.map((m, i) => (
                          <SelectItem key={m} value={String(i)}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>{locale === "es" ? "Año de destino" : "Target year"}</Label>
                    <Input
                      type="number"
                      className="border-[#00005b]/20 focus:border-[#00005b] min-w-0 overflow-hidden"
                      value={importPeriod.y}
                      onChange={(e) => setImportPeriod((p) => ({ ...p, y: Number(e.target.value) }))}
                    />
                  </div>
                </div>
                <div className="bg-muted p-3 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    {locale === "es" ? "Los datos se importarán a:" : "Data will be imported to:"}{" "}
                    <strong>
                      {MONTHS[importPeriod.m]} {importPeriod.y}
                    </strong>{" "}
                    {locale === "es" ? "en la sección" : "in the"}{" "}
                    <strong>
                      {importSection === "projectedSeguro"
                        ? t.projectedSecure
                        : importSection === "projectedEsperado"
                          ? t.projectedExpected
                          : t.actual}
                    </strong>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => document.getElementById("excel-import")?.click()}
                    className="flex-1 bg-gradient-to-r from-[#00005b] to-[#4c1d95] hover:from-[#00005b]/90 hover:to-[#4c1d95]/90"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {locale === "es" ? "Seleccionar archivo Excel" : "Select Excel file"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowImportDialog(false)}
                    className="border-[#00005b]/20 hover:bg-[#00005b]/5"
                  >
                    {locale === "es" ? "Cancelar" : "Cancel"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <footer className="text-center text-xs text-muted-foreground py-4 border-t border-[#00005b]/10">
            {locale === "es"
              ? "Diseñado para Inducom · UX/UI elevado · Colores diferenciados y leyendas por gráfico"
              : "Designed for Inducom · UX/UI · Differentiated colors and legends per chart"}
          </footer>

          <input
            id="excel-import"
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportExcel}
            style={{ display: "none" }}
          />
        </main>
      </div>
    </TooltipProvider>
  )
\
}
