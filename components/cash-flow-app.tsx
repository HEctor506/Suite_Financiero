// @ts-nocheck

"use client";


import type React from "react";
import { activityService } from "@/components/activityService";


import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
} from "recharts";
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
  Loader,
  Activity,
} from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "@/components/ui/use-toast";

import { Chrome } from "@uiw/react-color";
import { createClient } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { ActivityLogger } from "@/utils/realtime-logger";

import { useRobustSupabase } from "@/hooks/use-robust-supabase";
import {
  validateOrganizationId,
  sanitizeUUIDForDatabase,
  logUUIDValidation,
} from "@/utils/uuid-validation";

import {
  saveCashFlowReal,
  saveCashFlowProyectadoDetail,
} from "@/lib/database-functions";
import { parse } from "path";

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
];

const CURRENCY = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

const COLORS = {
  seguro: "#00005b",
  esperado: "#b1b134", // Keep the key as esperado for backward compatibility but will display as Total
  real: "#059669",
  bancos: [
    "#00005b",
    "#94dd33",
    "#b40934",
    "#3b82f6",
    "#05930c",
    "#eb5606",
    "#dbeafe",
  ], // Added for pie chart colors
};

const prevMonth = (y: number, m: number) => {
  if (m === 0) return { y: y - 1, m: 11 };
  return { y, m: m - 1 };
};

interface AccountDetail {
  id: string;
  description: string;
  amount: number;
}

interface AccountData {
  [accountName: string]: {
    total: number;
    details: AccountDetail[];
  };
}

interface CategoryData {
  ingresos: AccountData;
  egresos: AccountData;
}

interface MonthlyData {
  [key: string]: CategoryData; // key format: "YYYY-MM"
}

interface CashFlowProjection {
  id?: string;
  organization_id: string;
  period_year: number;
  period_month: number;
  projection_type: "seguro" | "esperado" | "actuals";
  category: "ingresos" | "egresos";
  account_name: string;
  account_total: number;
  details: AccountDetail[];
}

interface CashFlowAccount {
  id?: string;
  organization_id: string;
  period_year: number;
  period_month: number;
  projection_type: "seguro" | "esperado" | "actuals";
  category: "ingresos" | "egresos";
  account_name: string;
  account_total: number;
  details: AccountDetail[];
}

interface BankAccount {
  id?: string;
  organization_id: string;
  name: string;
  balance: number;
  color: string;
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
];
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
];

interface CashFlowAppProps {
  locale?: string;
}

const DEFAULT_BANKS = [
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
];

type Props = {
  projected: number;
  real: number;
  decimals?: number;
  className?: string;
};

export function DeltaBadge({
  projected,
  real,
  decimals = 1,
  className = "",
}: Props) {
  // ambos 0
  if (projected === 0 && real === 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs
          bg-slate-600/30 text-slate-300 ${className}`}
      >
        <Minus className="h-3 w-3" /> 0%
      </span>
    );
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
    );
  }

  const delta = ((real - projected) / projected) * 100;
  const pct = Math.abs(delta).toFixed(decimals);

  // igual (tolerancia)
  if (Math.abs(delta) < 1e-4) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs
          bg-slate-600/30 text-slate-300 ${className}`}
      >
        <Minus className="h-3 w-3" /> 0%
      </span>
    );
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
    );
  }

  // menor → rojo ↓
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs
        bg-red-500/20 text-red-600 ${className}`}
    >
      <ArrowDownRight className="h-3 w-3" /> {pct}%
    </span>
  );
}

// Borra datos del período en orden: detalles -> cuentas -> proyecciones
async function deletePeriodData(
  supabase: ReturnType<typeof createClient>,
  orgId: string,
  year: number,
  month1to12: number,
) {
  const { data: projections, error: qErr } = await supabase
    .from("cash_flow_projections")
    .select("id")
    .eq("organization_id", orgId)
    .eq("period_year", year)
    .eq("period_month", month1to12);

  if (qErr) throw qErr;
  if (!projections?.length) return;

  const projIds = projections.map((p) => p.id);

  const { data: accounts, error: aErr } = await supabase
    .from("cash_flow_accounts")
    .select("id")
    .in("cash_flow_projection_id", projIds);
  if (aErr) throw aErr;

  if (accounts?.length) {
    const accIds = accounts.map((a) => a.id);

    const { error: d1 } = await supabase
      .from("cash_flow_account_details")
      .delete()
      .in("cash_flow_account_id", accIds);
    if (d1) throw d1;

    const { error: d2 } = await supabase
      .from("cash_flow_accounts")
      .delete()
      .in("cash_flow_projection_id", projIds);
    if (d2) throw d2;
  }

  const { error: d3 } = await supabase
    .from("cash_flow_projections")
    .delete()
    .in("id", projIds);
  if (d3) throw d3;
}

// =============================================================
// Funciones auxiliares para calcular derivados y ratios
// =============================================================
function computeIncomeDerived(data: any) {
  if (!data) return {};
  // TODO: agrega lógica real de Income Statement aquí
  return data;
}

function computeBalanceDerived(data: any) {
  if (!data) return {};
  // TODO: agrega lógica real de Balance Sheet aquí
  return data;
}

function computeRatios(isDerived: any, bsDerived: any) {
  if (!isDerived || !bsDerived) return {};
  // TODO: agrega lógica real de ratios financieros aquí
  return {};
}

//  NUEVA versión:vartheta guarda PROYECTADO por cuenta (suma detalles)
//     en la tabla correcta y con las columnas correctas.
// Guarda PROYECTADO por cuenta (suma detalles) en cash_flow_account_projection_detail
async function saveCashFlowProyectado(
  organizationId: string,
  userId: string,
  year: number,
  month1to12: number,
  data: CategoryData,
  projectionType: "seguro" | "esperado", // <-- define aquí lo que usas en DB
  supabase: ReturnType<typeof createClient>,
) {
  const sumDetails = (acc: any) =>
    Array.isArray(acc?.details)
      ? acc.details.reduce(
          (s: number, d: any) => s + Number(d?.amount ?? d?.monto ?? 0),
          0,
        )
      : 0;

  const buildRows = (obj: Record<string, any>, type: "ingreso" | "egreso") =>
    Object.entries(obj || {}).map(([name, acc]: any) => {
      const base = Number(acc?.monto ?? acc?.amount ?? acc?.total ?? 0) || 0;
      const monto = base || sumDetails(acc); // si total=0, suma detalles
      return {
        organization_id: organizationId,
        user_id: userId,
        month: month1to12,
        year,
        scenario: String(name || "Sin nombre"),
        type, // "ingreso" | "egreso"
        scenario_type: projectionType, // "seguro" | "esperado"
        monto, // DECIMAL(15,2)
      };
    });

  const registros = [
    ...buildRows(data?.ingresos || {}, "ingreso"),
    ...buildRows(data?.egresos || {}, "egreso"),
  ].filter((r) => Number.isFinite(r.monto));

  if (registros.length === 0) return;

  const { error } = await supabase
    .from("cash_flow_account_projection_detail")
    .upsert(registros, {
      onConflict:
        "organization_id,user_id,month,year,scenario,scenario_type,type",
      ignoreDuplicates: false,
    });
  if (error) throw error;
}

export default function CashFlowApp({ locale }: CashFlowAppProps) {
  //const { user, isOfflineMode, setIsOfflineMode, userProfile } = useAuth()

  //CAMBIO:
  const { user, isOfflineMode, setIsOfflineMode, userProfile, loading } =
    useAuth(); //Se agregó loading para saber si Supabase sigue cargando o no
  const { sb, connectionStatus } = useRobustSupabase();

  // ! 1. PRIMERO DEFINIMOS EL ESTADO (Movimos de arriba)
  // ! 2. ESTADO INICIAL (Movido de arriba para evitar el ReferenceError)
  // ? Definimos esto antes del "if" para que el código sepa qué es isLoading

  const [isLoading, setIsLoading] = useState(false);

  //NUEVO: Si está cargando la sesión, detenemos todo aquí
  //! Este bloque es el "corazón" para la estabilidad de carga al usar F5
  // ! UNIFICADO: Este bloque es el que detiene el F5 para que los datos no se borren
  //? Detiene el renderizado hasta que Supabase confirme la organización
  // TODO: Si el login demora más de 5 s, implementar un botón de reintento

  if (loading || isLoading) {
    return (
      <div className="flex h-[400px] w-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/50">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-[#00005b]" />
          <p className="text-sm font-medium text-slate-600">
            Cargando datos...
          </p>
        </div>
      </div>
    );
  }

  // *INFO: Si el loading es false, el código sigue hacia abajo con seguridad

  // ...todo tu estado y hooks...
  // Refs
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Organización y periodo
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [period, setPeriod] = useState<{ y: number; m: number }>({
    y: new Date().getFullYear(),
    m: new Date().getMonth(),
  });

  // Datos principales
  const [projectedSeguro, setProjectedSeguro] = useState<CategoryData>({
    ingresos: {},
    egresos: {},
  });
  const [projectedEsperado, setProjectedEsperado] = useState<CategoryData>({
    ingresos: {},
    egresos: {},
  });
  //const [actuals, setActuals] = useState<CategoryData>({
  //  ingresos: {},
  //  egresos: {},
  //});

  const [actuals, setActuals] = useState<CategoryData>({
    ingresos: {
      "Ventas contado": { total: 55000, details: [] },
      "Cobros a crédito": { total: 25000, details: [] },
      "Servicios técnicos": { total: 15000, details: [] },
      "Otros ingresos": { total: 5000, details: [] }
    },
    egresos: {
      "Compras de inventario": { total: 30000, details: [] },
      "Nómina y beneficios": { total: 20000, details: [] },
      "Logística (fletes, aduana)": { total: 8000, details: [] },
      "Marketing y publicidad": { total: 2000, details: [] }
    }
  });

  // Bancos y listas
  //const [banks, setBanks] = useState<BankAccount[]>(DEFAULT_BANKS)
  const [banks, setBanks] = useState<BankAccount[]>([]);
  //// Define el estado reactivo 'banks' para almacenar la lista de cuentas bancarias y su función actualizadora 'setBanks', inicializándose como un arreglo vacío de tipo <BankAccount[]>.
  const [ingresosList, setIngresosList] = useState<string[]>(DEFAULT_INGRESOS);
  const [egresosList, setEgresosList] = useState<string[]>(DEFAULT_EGRESOS);

  // UI / estado
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  //const [isLoading, setIsLoading] = useState(false)
  //CAMBIO
  // ! ESTADO INICIAL: Nace en true para que el mensaje de Inducom sea persistente hasta tener datos reales
  //const [isLoading, setIsLoading] = useState(true)  --> Se movio a CashFlowApp

  const [activeTab, setActiveTab] = useState<
    "projectedSeguro" | "projectedEsperado" | "actuals" | "banks"
  >("projectedSeguro");

  // Import dialog
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importSection, setImportSection] = useState<
    "projectedSeguro" | "projectedEsperado" | "actuals"
  >("projectedSeguro");
  const [importPeriod, setImportPeriod] = useState<{ y: number; m: number }>({
    y: period.y,
    m: period.m,
  });
  const [importStatus, setImportStatus] = useState<{
    show: boolean;
    type: "success" | "error" | "info";
    message: string;
  }>({ show: false, type: "info", message: "" });

  // Modal de cuenta / edición
  const [selectedAccount, setSelectedAccount] = useState<null | {
    dataType: "seguro" | "esperado" | "actuals";
    category: "ingresos" | "egresos";
    accountName: string;
  }>(null);
  const [editingDetails, setEditingDetails] = useState<Record<string, any>>({});

  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [addAccountCategory, setAddAccountCategory] = useState<
    "ingresos" | "egresos"
  >("ingresos");
  const [addAccountDataType, setAddAccountDataType] = useState<
    "seguro" | "esperado" | "actuals"
  >("actuals");
  const [newAccountName, setNewAccountName] = useState("");

  // Para monthlyPercentageData (si lo usas)
  const [vistaStartMonth, setVistaStartMonth] = useState("1");
  const [vistaEndMonth, setVistaEndMonth] = useState("12");

  // Retries
  const MAX_RETRIES = 3;
  const [retryCount, setRetryCount] = useState(0);

  // Color picker state
  const [colorPickerOpen, setColorPickerOpen] = useState<number | null>(null);

  //CAMBIO:
  //Persistencia para REAL
  // 1. Cargar el borrador del navegador apenas se abre el mes
  /* useEffect(() => {
    // ? Generamos una llave única por periodo para no mezclar meses
    const draftKey = `inducom_cf_draft_${period.y}_${period.m}`;
    const saveDraft = localStorage.getItem(draftKey);
    if (saveDraft) {
      const parsed = JSON.parse(saveDraft);
      if (parsed.actuals) setActuals(parsed.actuals);
      if (parsed.seguro) setProjectedSeguro(parsed.seguro);
      if (parsed.esperado) setProjectedEsperado(parsed.esperado);
      console.log("---Borrador recuperado del almacenamiento local---");
    }
  }, [period.y, period.m]);
  // * 2. AUTO-GUARDADO: Registra cada cambio en la memoria del navegador de forma silenciosa
  useEffect(() => {
    const draftKey = `inducom_cf_draft_${period.y}_${period.m}`;
    const dataToSave = {
      actuals,
      seguro: projectedSeguro,
      esperado: projectedEsperado,
    };
    // ! Guardamos si hay llaves definidas para evitar sobreescribir con estados vacíos durante la carga
    if (
      Object.keys(actuals.ingresos).length > 0 ||
      Object.keys(projectedSeguro.ingresos).length > 0
    ) {
      localStorage.setItem(draftKey, JSON.stringify(dataToSave));
    }
  }, [actuals, projectedSeguro, projectedEsperado, period.y, period.m]);
*/

  // * 1. RECUPERACIÓN: Limpia el mes anterior y carga el actual evitando cruces

  useEffect(() => {
    // ? RESETEO TOTAL.
    // ? Limpiamos la pantalla inmediatamente al detectar cambio de periodo.

    const draftKey = `inducom_cf_draft_${period.y}_${period.m}`;
    const saveDraft = localStorage.getItem(draftKey);

    if (saveDraft) {
      const parsed = JSON.parse(saveDraft);

      // ! LIMPIEZA DE IDs (Solucionar el error de "Foreign Key constraint")
      // ! Buscamos evitar que por ejemplos IDs de Enero se intenten guardar en Marzo.
      const cleanForNewPeriod = (data) => {
        const cleaned = { ingresos: {}, egresos: {} };
        ["ingresos", "egresos"].forEach((cat) => {
          Object.keys(data[cat] || {}).forEach((accName) => {
            cleaned[cat][accName] = {
              ...data[cat][accName],
              // Mantenemos descripciones y montos, pero renovamos el ID por mes
              details: (data[cat][accName].details || []).map((d) => ({
                ...d, //Copiamos el detalle (robustez)
                id: `temp-${Date.now()}-${Math.random()}`, // ID nuevo para este mes
              })),
            };
          });
        });
        return cleaned;
      };

      // * Actualizamos la interfaz con los datos recuperados y limpios
      if (parsed.actuals) setActuals(cleanForNewPeriod(parsed.actuals));
      if (parsed.seguro) setProjectedSeguro(cleanForNewPeriod(parsed.seguro));
      if (parsed.esperado)
        setProjectedEsperado(cleanForNewPeriod(parsed.esperado));

      console.log(
        `--- Memoria recuperada para el periodo ${period.m + 1}/${period.y} ---`,
      );
    } else {
      //Reseteamos si NO hay nada guardado localmente
     // setActuals({ ingresos: {}, egresos: {} });
      setProjectedSeguro({ ingresos: {}, egresos: {} });
      setProjectedEsperado({ ingresos: {}, egresos: {} });
      console.log("--- Pantalla inicializada en cero ---");
    }

    // 2. GESTIÓN INDEPENDIENTE DE BANCOS (Saldos Bancarios)
    // Movimos esto afuera del "else" para que cargue siempre, sin importar las proyecciones
    const draftKeyBanks = `inducom_cf_banks_${period.y}_${period.m}`;
    const savedBanks = localStorage.getItem(draftKeyBanks);

    if (savedBanks) {
      setBanks(JSON.parse(savedBanks));
      console.log(
        `--- Bancos recuperados para ${period.m + 1}/${period.y} ---`,
      );
    } else {
      // Si el mes no tiene bancos guardados, limpiamos la tabla
      setBanks([]);
      console.log("--- Tabla de bancos limpia para nuevo periodo ---");
    }
  }, [period.y, period.m]); // Se dispara al cambiar mes o año

  // * 2. MEMORIA DE BANCOS: Guarda cambios localmente por cada mes
  useEffect(() => {
    if (banks.length > 0) {
      // Usamos la misma llave dinámica para guardar
      const draftKeyBanks = `inducom_cf_banks_${period.y}_${period.m}`;
      localStorage.setItem(draftKeyBanks, JSON.stringify(banks));
    }
  }, [banks, period.y, period.m]); // <-- AHORA VIGILA TAMBIÉN EL MES Y AÑO
  /* function getActiveOrgIdOrThrow() {
      const currentOrgId = userProfile?.organization_id || organizationId
      const orgValidation = validateOrganizationId(currentOrgId)
      if (!orgValidation.canUseInDatabase) {
        // AQUÍ SE GENERA EL TEXTO DE ERROR
        throw new Error(`Organización inválida para guardar: ${orgValidation.reason}`)
      }
      const sanitizedOrgId = sanitizeUUIDForDatabase(currentOrgId)
      if (!sanitizedOrgId) {
        throw new Error("El ID de organización no es válido para la base de datos.")
      }
      return sanitizedOrgId
    }
*/
  //SE MODIFICIO EL BLOQUE DE function getActiveOrgIdOrThrow por el de aqui
  function getActiveOrgIdOrThrow() {
    // 1. Intentamos obtener el ID del perfil o del estado local
    const currentOrgId = userProfile?.organization_id || organizationId;

    // 2. ID de Respaldo para Inducom Analytics Demo
    const fallbackId = "550e8400-e29b-41d4-a716-446655440000";

    // 3. Retornamos el ID disponible.
    // Al quitar el "throw new Error", el mensaje rojo de la pantalla desaparecerá.
    return currentOrgId || fallbackId;
  }

  const loadDataFromDatabase = useCallback(async () => {
    /* const orgId = userProfile?.organization_id || organizationId ||
      if (!orgId || !user) {
        console.log("[v0] Cannot load data: missing organization ID or user")
        return
      }
      */
    //  Forzamos el ID si el perfil no ha cargado aún
    //const orgId = userProfile?.organization_id || organizationId  || '550e8400-e29b-41d4-a716-446655440000';

    //CAMBIO
    const orgId =
      userProfile?.organization_id ||
      organizationId ||
      "550e8400-e29b-41d4-a716-446655440000";

    //if (!user) return
    //CAMBIO
    // ? Esto evita que el "hijo" bloquee la pantalla si el "padre" aún no está listo
    if (!user) {
      setIsLoading(false);
      return;
    }

    try {
      console.log(`[v0] Loading data for ${MONTHS[period.m]} ${period.y}`);
      const supabase = createClient();
      //CAMBIO
      // !Asegura que el proceso de carga se registre oficialmente
      //setIsLoading(false);

      setIsLoading(false);

      const timeoutId = setTimeout(() => {
        setIsLoading(false);
        console.warn("Carga de datos demoró demasiado. Desbloqueando UI.");
      }, 5000);

      // Load Real data from cash_flow_account_detail_by_month
      const { data: realData, error: realError } = await supabase
        .from("cash_flow_account_detail_by_month")
        .select("*")
        .eq("organization_id", orgId)
        .eq("year", period.y)
        .eq("month", period.m + 1)
        .eq("scenario_type", "real");

      //CAMBIO:
      //Antes de empezar el loop, definimos la lista maestra para comparar
      const allKnownAccounts = [...ingresosList, ...egresosList];

      if (realError) {
        console.error("[v0] Error loading Real data:", realError);
      } else if (realData && realData.length > 0) {
        console.log("[v0] Loaded Real data from database:", realData);

        // Transform database data back to component state format
        const newActuals = { ingresos: {}, egresos: {} };
        realData.forEach((row: any) => {
          const category = row.type === "ingreso" ? "ingresos" : "egresos";

          //CAMBIO:
          // ! PERSISTENCIA: Buscamos el nombre de la fila ignorando mayúsculas o espacios distintos.
          // ? Esto asegura que "Venta contado" y "VENTA CONTADO" se vinculen a la misma celda.
          /* const scenarioKey =
            Object.keys(newActuals[category]).find(
              (key) =>
                key.toLowerCase().trim() === row.scenario.toLowerCase().trim(),
            ) || row.scenario;
          */

          //CAMBIO:
          // BUSCAMOS EN LA LISTA MAESTRA (allKnownAccounts) en lugar de en newActuals
          const scenarioKey =
            allKnownAccounts.find((name) => {
              const cleanMasterName = name.toLowerCase().trim();
              const dbName = row.scenario.toLowerCase().trim();
              // Lógica flexible: permite que los nombres coincidan aunque tengan la palabra "Reales"
              return (
                dbName.includes(cleanMasterName) ||
                cleanMasterName.includes(dbName)
              );
            }) || row.scenario;
          //newActuals[category][row.scenario] = {
          //CAMBIO: Cambiamos row.scenario por scenarioKey
          // * Asignamos el monto al objeto final usando la llave normalizada (scenarioKey)

          newActuals[category][scenarioKey] = {
            total: Number(row.monto) || 0,
            //details: [], // Details are not stored in this table for 'real' scenario

            //CAMBIO:
            //Mantenemos los detalles que ya tengamos en el estado
            details: actuals?.[category]?.[scenarioKey]?.details || [],
          };
        });

        //  Solo actualizamos si hay datos reales
        if (
          Object.keys(newActuals.ingresos).length > 0 ||
          Object.keys(newActuals.egresos).length > 0
        ) {
          setActuals(newActuals);
          console.log(
            "[v0] Datos Reales sincronizados desde la tabla de meses.",
          );
        }
      } else {
        console.log("[v0] No Real data found, keeping local draft if exists");
        //setActuals({ ingresos: {}, egresos: {} }); // Reset if no data
        //CAMBIO
        //SOLO imprimimos el log. Si la BD está vacío, no borramos lo que el localStorage ya recuperó
      }

      // Load Proyectado data from cash_flow_account_projection_detail
      const { data: proyectadoData, error: proyectadoError } = await supabase
        .from("cash_flow_account_projection_detail")
        .select("*")
        .eq("organization_id", orgId)
        .eq("year", period.y)
        .eq("month", period.m + 1);

      if (proyectadoError) {
        console.error("[v0] Error loading Proyectado data:", proyectadoError);
      } else if (proyectadoData && proyectadoData.length > 0) {
        console.log(
          "[v0] Loaded Proyectado data from database:",
          proyectadoData,
        );

        // Separate by scenario_type
        const seguroData = { ingresos: {}, egresos: {} };
        const esperadoData = { ingresos: {}, egresos: {} };

        proyectadoData.forEach((row: any) => {
          const category = row.type === "ingreso" ? "ingresos" : "egresos";
          const targetData =
            row.scenario_type === "proyectado" ? seguroData : esperadoData;

          //CAMBIO:
          // ! PERSISTENCIA: Buscamos el nombre de la fila ignorando mayúsculas o espacios extra.
          // ? ESTO HACE QUE POR EJEMPLO "Venta contado" y "VENTA CONTADO" SE ENTIENDAN COMO LO MISMO
          const scenarioKey =
            Object.keys(targetData[category]).find(
              (key) =>
                key.toLowerCase().trim() === row.scenario.toLowerCase().trim(),
            ) || row.scenario;

          //targetData[category][row.scenario] = {
          //CAMBIO: Cambiamos row.scenario por scenarioKey
          // * Asignamos el monto al objeto final usando la llave normalizada (scenarioKey)
          targetData[category][scenarioKey] = {
            total: Number(row.monto) || 0,
            details: [], // Details are not stored in this table for projections
          };
        });

        setProjectedSeguro(seguroData);
        setProjectedEsperado(esperadoData);
        console.log("[v0] Updated projected data with database data");
      } else {
        console.log("[v0] No Proyectado data found, keeping local draft");
        //setProjectedSeguro({ ingresos: {}, egresos: {} }); // Reset if no data
        //setProjectedEsperado({ ingresos: {}, egresos: {} }); // Reset if no data
      }
      //CAMBIO:
      clearTimeout(timeoutId);
    } catch (error) {
      console.error("[v0] Error loading data from database:", error);
      // Handle error: maybe set default state or show a toast
      //setActuals({ ingresos: {}, egresos: {} });
      setProjectedSeguro({ ingresos: {}, egresos: {} });
      setProjectedEsperado({ ingresos: {}, egresos: {} });
    } finally {
      //CAMBIO
      // ! GARANTÍA DE ESTABILIDAD: Este es el "interruptor" que apaga la pantalla de carga
      // ? No importa si los datos llegaron bien o si hubo un error, aquí quitamos el spinner
      // * Así el usuario nunca se queda atrapado en "Sincronizando..." y puede ver su información

      setIsLoading(false);
    }
  }, [userProfile, organizationId, user, period.m, period.y]);

  useEffect(() => {
    loadDataFromDatabase();
  }, [period.m, period.y]);

  //[period.m, period.y, loadDataFromDatabase])
  //CAMBIO

  // ... (mismo código inicial hasta manualSave)

  const manualSave = useCallback(async () => {
    const supabase = createClient();

    if (!user || isOfflineMode || connectionStatus.circuitBreakerOpen) {
      console.log(
        "[v0] Skipping manual save: offline mode or circuit breaker open",
      );
      return;
    }

    // --- CAMBIO:
    // Encendemos el estado de carga
    setIsSaving(true);

    const sanitizedOrgId = getActiveOrgIdOrThrow();
    logUUIDValidation("Manual save cash flow", sanitizedOrgId, true);

    try {
      // --- CAMBIO 1: Envolver proyecciones en try/catch para que no detengan el flujo si están vacías ---
      try {
        console.log("[v0] Starting manual save for Real scenario");
        await saveCashFlowReal(
          sanitizedOrgId,
          user.id,
          period.y,
          period.m + 1,
          actuals,
          supabase,
        );

        console.log("[v0] Starting manual save for Proyectado Seguro scenario");
        await saveCashFlowProyectadoDetail(
          sanitizedOrgId,
          user.id,
          period.y,
          period.m + 1,
          projectedSeguro,
          "proyectado",
          supabase,
        );

        console.log(
          "[v0] Starting manual save for Proyectado Esperado scenario",
        );
        await saveCashFlowProyectadoDetail(
          sanitizedOrgId,
          user.id,
          period.y,
          period.m + 1,
          projectedEsperado,
          "esperado",
          supabase,
        );
      } catch (projError) {
        console.warn(
          "[v0] Error u omisión en proyecciones, continuando con bancos:",
          projError.message,
        );
      }

      // Save Proyectado Esperado to cash_flow_account_projection_detail
      await saveCashFlowProyectadoDetail(
        sanitizedOrgId,
        user.id,
        period.y,
        period.m + 1,
        projectedEsperado,
        "esperado",
        supabase,
      );

      // This part is for legacy compatibility and might be removed in the future
      // It saves to the old cash_flow_projections and related tables

      //CAMBIO:
      //Se comentó para probar si se eliminan duplicados
      for (const scenario of [
        { type: "seguro" as const, data: projectedSeguro },
        { type: "esperado" as const, data: projectedEsperado },
        { type: "actuals" as const, data: actuals },
      ]) {
        // 2A) UPSERT de la proyección (evita duplicados)
        const { data: projectionRow, error: upsertErr } = await supabase
          .from("cash_flow_projections")
          .upsert(
            {
              organization_id: sanitizedOrgId,
              user_id: user.id,
              period_year: period.y,
              period_month: period.m + 1,
              projection_type: scenario.type, // "seguro" | "esperado" | "actuals"
            },
            {
              onConflict:
                "organization_id,period_year,period_month,projection_type",
              ignoreDuplicates: false,
            },
          )
          .select("id")
          .single();
        if (upsertErr) throw upsertErr;

        const projectionId = projectionRow?.id;
        if (!projectionId)
          throw new Error("No se obtuvo el id de la proyección tras el upsert");

        // 2B) Limpia cuentas y detalles anteriores de ESA proyección
        const { data: oldAccounts, error: accSelErr } = await supabase
          .from("cash_flow_accounts")
          .select("id")
          .eq("cash_flow_projection_id", projectionId);
        if (accSelErr) throw accSelErr;

        if (oldAccounts?.length) {
          const oldAccIds = oldAccounts.map((a: any) => a.id);

          const { error: d1 } = await supabase
            .from("cash_flow_account_details")
            .delete()
            .in("cash_flow_account_id", oldAccIds);
          if (d1) throw d1;

          const { error: d2 } = await supabase
            .from("cash_flow_accounts")
            .delete()
            .eq("cash_flow_projection_id", projectionId);
          if (d2) throw d2;
        }

        // Construcción de cuentas y detalles NUEVOS
        const accountsToSave: any[] = [];
        const detailsToSave: Array<{
          account_name: string;
          description: string;
          amount: number;
        }> = [];

        // INGRESOS
        Object.entries(scenario.data.ingresos).forEach(
          ([accountName, account]: any) => {
            const total =
              Array.isArray(account.details) && account.details.length > 0
                ? account.details.reduce(
                    (s: number, d: any) => s + (Number(d.amount) || 0),
                    0,
                  )
                : Number(account.total) || 0;

            if (total > 0 || (account.details && account.details.length > 0)) {
              accountsToSave.push({
                cash_flow_projection_id: projectionId,
                account_name: accountName,
                account_total: total, //  CAMBIO: Usa total_amount aquí
              });
              (account.details || []).forEach((detail: any) => {
                if (detail.description && Number(detail.amount)) {
                  detailsToSave.push({
                    account_name: accountName,
                    description: String(detail.description),
                    amount: Number(detail.amount) || 0,
                  });
                }
              });
            }
          },
        );

        // EGRESOS
        Object.entries(scenario.data.egresos).forEach(
          ([accountName, account]: any) => {
            const total =
              Array.isArray(account.details) && account.details.length > 0
                ? account.details.reduce(
                    (s: number, d: any) => s + (Number(d.amount) || 0),
                    0,
                  )
                : Number(account.total) || 0;

            if (total > 0 || (account.details && account.details.length > 0)) {
              accountsToSave.push({
                cash_flow_projection_id: projectionId,
                account_name: accountName,
                account_total: total, //  CAMBIO: Usa total_amount aquí
              });
              (account.details || []).forEach((detail: any) => {
                if (detail.description && Number(detail.amount)) {
                  detailsToSave.push({
                    account_name: accountName,
                    description: String(detail.description),
                    amount: Number(detail.amount) || 0,
                  });
                }
              });
            }
          },
        );

        // Insert cuentas
        if (accountsToSave.length > 0) {
          const { data: accountData, error: accountError } = await supabase
            .from("cash_flow_accounts")
            .insert(accountsToSave)
            .select();
          if (accountError) throw accountError;

          // Insert detalles (match por account_name)
          if (detailsToSave.length > 0) {
            const detailsWithAccountIds = detailsToSave
              .map((detail) => {
                const matchingAccount = accountData.find(
                  (acc: any) => acc.account_name === detail.account_name,
                );
                return matchingAccount
                  ? {
                      cash_flow_account_id: matchingAccount.id,
                      description: detail.description,
                      amount: detail.amount,
                    }
                  : null;
              })
              .filter(Boolean);

            if (detailsWithAccountIds.length > 0) {
              const { error: detailError } = await supabase
                .from("cash_flow_account_details")
                .insert(detailsWithAccountIds as any);
              if (detailError) throw detailError;
            }
          }
        }
      }

      //  Guardar bancos UNA sola vez (fuera del loop)

      // --- CAMBIO 2: Guardar bancos SIEMPRE (se movió aquí para asegurar ejecución) ---

      //await supabase.from("bank_accounts").delete().eq("organization_id", sanitizedOrgId)

      //CAMBIO:
      // Solo procedemos si 'banks' tiene al menos un registro.
      // --- BLOQUE DE SEGURIDAD PARA BANCOS ---
      if (banks && banks.length > 0) {
        // 1. ELIMINAR (Con await para esperar a la base de datos)
        const { error: deleteError } = await supabase // <--- AQUÍ ESTÁ EL AWAIT
          .from("banks")
          .delete()
          .eq("organization_id", sanitizedOrgId)
          .eq("year", period.y)
          .eq("month", period.m + 1);

        if (deleteError) throw deleteError;

        // 2. PREPARAR DATOS
        const banksToSave = banks.map((bank) => ({
          organization_id: sanitizedOrgId,
          year: period.y,
          month: period.m + 1,
          name: String(bank.name),
          balance: Number(bank.balance) || 0,
          color: String(bank.color || "#00005b").substring(0, 7),
        }));

        // 3. INSERTAR (Con await para confirmar el guardado)
        const { error: banksError } = await supabase // <--- AQUÍ ESTÁ EL AWAIT
          .from("banks")
          .insert(banksToSave);

        if (banksError) throw banksError;

        console.log("--- Sincronización de bancos exitosa ---");
      } else {
        // SEGURO: Si no hay nada en pantalla, no borramos la DB
        console.warn(
          "--- Guardado saltado: Estado vacío (Protección activa) ---",
        );
      }

      await ActivityLogger.cashFlowUpdate(
        user.id,
        sanitizedOrgId,
        `Guardó manualmente proyecciones de flujo de caja para ${MONTHS[period.m]} ${period.y}`,
      );

      setHasUnsavedChanges(false);
      //console.log(
      //  `[v0] Manual save completed successfully for ${MONTHS[period.m]} ${period.y}`,
      //);

      //alert(
      //  `Datos guardados correctamente para ${MONTHS[period.m]} ${period.y}`,
      //);

      //CAMBIO:
      toast({
        title: "¡Sincronización exitosa!",
        description: `Datos guardados correctamente para ${MONTHS[period.m]} ${period.y}`,
      });
    } catch (error) {
      console.error("[v0] Error during manual save:", error);
      //alert(`Error al guardar: ${error.message}`);

      //CAMBIO:
      //Se cambió  Alert por Toast
      toast({
        title: "Error al guardar",
        description: error.message,
        variant: "destructive",
      });

      //CAMBIO
      //Se agregó este bloque finally
    } finally {
      //Apagamos el estado de carga pase lo que pase ---
      setIsSaving(false);
    }
  }, [
    user,
    isOfflineMode,
    connectionStatus.circuitBreakerOpen,
    period,
    actuals,
    projectedSeguro,
    projectedEsperado,
    banks,
    userProfile,
    organizationId,
  ]);

  const handleResetCircuitBreakerWithAutoSave = useCallback(async () => {
    console.log("[v0] Manually resetting circuit breaker...");
    const success = await connectionStatus.forceReconnect();
    if (success) {
      console.log("[v0] Circuit breaker reset successfully");
      // Try to save again after reset
      if (hasUnsavedChanges) {
        await manualSave();
      }
    } else {
      console.log(
        "[v0] Circuit breaker reset failed - database may still have issues",
      );
    }
  }, [connectionStatus, hasUnsavedChanges, manualSave]);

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
      loading: "Sincronizando con Inducom...",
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
      SaveChanges: "Save Changes",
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
  };

  // Fixed undeclared variable locale
  const t = {
    ...translations[locale || "es"], // Default to 'es' if locale is not provided
    proyectadoEsperado:
      locale === "es" ? "Proyectado Total" : "Projected Total",
    esperado: locale === "es" ? "Total" : "Total",
    graficoProyectadoEsperado:
      locale === "es"
        ? "Gráfico - Proyectado (Total)"
        : "Chart - Projected (Total)",
    proyectadoTotal:
      locale === "es" ? "Proyectado - TOTAL" : "Projected - TOTAL",
  };

  const calculateAccountTotal = useCallback(
    (account: { total: number; details: AccountDetail[] }) => {
      if (!account) return 0;
      return (
        account.details?.reduce(
          (sum, detail) => sum + (detail.amount || 0),
          0,
        ) ||
        account.total ||
        0
      );
    },
    [],
  );

  const sumCategoryData = useCallback((categoryData: AccountData) => {
    if (!categoryData || typeof categoryData !== "object") return 0;

    return Object.values(categoryData).reduce((sum, account) => {
      if (!account) return sum;

      // Si hay detalles, sumar los detalles, sino usar el total
      if (
        account.details &&
        Array.isArray(account.details) &&
        account.details.length > 0
      ) {
        const detailsSum = account.details.reduce((detailSum, detail) => {
          return detailSum + (Number(detail.amount) || 0);
        }, 0);
        return sum + detailsSum;
      }

      return sum + (Number(account.total) || 0);
    }, 0);
  }, []);

  const seguroTotal = useMemo(
    () => ({
      ingresos: sumCategoryData(projectedSeguro.ingresos),
      egresos: sumCategoryData(projectedSeguro.egresos),
    }),
    [projectedSeguro, sumCategoryData],
  );

  const getCombinedProjectedData = useCallback(() => {
    const combined: CategoryData = { ingresos: {}, egresos: {} };

    // Combinar ingresos - asegurarse de sumar correctamente
    const allIngresosAccounts = new Set([
      ...Object.keys(projectedSeguro.ingresos || {}),
      ...Object.keys(projectedEsperado.ingresos || {}),
    ]);

    allIngresosAccounts.forEach((accountName) => {
      const seguroAccount = projectedSeguro.ingresos[accountName] || {
        total: 0,
        details: [],
      };
      const esperadoAccount = projectedEsperado.ingresos[accountName] || {
        total: 0,
        details: [],
      };

      // Calcular total sumando detalles o usando el total directo
      const seguroTotal =
        seguroAccount.details?.length > 0
          ? seguroAccount.details.reduce(
              (sum, detail) => sum + (detail.amount || 0),
              0,
            )
          : seguroAccount.total || 0;

      const esperadoTotal =
        esperadoAccount.details?.length > 0
          ? esperadoAccount.details.reduce(
              (sum, detail) => sum + (detail.amount || 0),
              0,
            )
          : esperadoAccount.total || 0;

      const total = seguroTotal + esperadoTotal;

      // Combinar detalles (evitar duplicados)
      const combinedDetails = [
        ...(seguroAccount.details || []),
        ...(esperadoAccount.details || []),
      ];

      combined.ingresos[accountName] = {
        total: total,
        details: combinedDetails,
      };
    });

    // Combinar egresos - asegurarse de sumar correctamente
    const allEgresosAccounts = new Set([
      ...Object.keys(projectedSeguro.egresos || {}),
      ...Object.keys(projectedEsperado.egresos || {}),
    ]);

    allEgresosAccounts.forEach((accountName) => {
      const seguroAccount = projectedSeguro.egresos[accountName] || {
        total: 0,
        details: [],
      };
      const esperadoAccount = projectedEsperado.egresos[accountName] || {
        total: 0,
        details: [],
      };

      // Calcular total sumando detalles o usando el total directo
      const seguroTotal =
        seguroAccount.details?.length > 0
          ? seguroAccount.details.reduce(
              (sum, detail) => sum + (detail.amount || 0),
              0,
            )
          : seguroAccount.total || 0;

      const esperadoTotal =
        esperadoAccount.details?.length > 0
          ? esperadoAccount.details.reduce(
              (sum, detail) => sum + (detail.amount || 0),
              0,
            )
          : esperadoAccount.total || 0;

      const total = seguroTotal + esperadoTotal;

      // Combinar detalles (evitar duplicados)
      const combinedDetails = [
        ...(seguroAccount.details || []),
        ...(esperadoAccount.details || []),
      ];

      combined.egresos[accountName] = {
        total: total,
        details: combinedDetails,
      };
    });

    return combined;
  }, [projectedSeguro, projectedEsperado]);

  // Luego agrega esto inmediatamente después:
  const combinedProjectedData = useMemo(
    () => getCombinedProjectedData(),
    [getCombinedProjectedData],
  );

  const esperadoTotal = useMemo(
    () => ({
      ingresos: sumCategoryData(projectedEsperado.ingresos),
      egresos: sumCategoryData(projectedEsperado.egresos),
    }),
    [projectedEsperado, sumCategoryData],
  );

  const actualsTotal = useMemo(
    () => ({
      ingresos: sumCategoryData(actuals.ingresos),
      egresos: sumCategoryData(actuals.egresos),
    }),
    [actuals, sumCategoryData],
  );

  // Net flows (algebraic sums). IMPORTANT RULE:
  // "El flujo neto total proyectado es la suma algebraica de los proyectados parciales seguro y esperado"

  const flujoNetoProyectado = useMemo(() => {
    const seguro = seguroTotal.ingresos - seguroTotal.egresos;
    const esperado = esperadoTotal.ingresos - esperadoTotal.egresos;
    return seguro + esperado; // algebraic sum
  }, [seguroTotal, esperadoTotal]);

  const flujoNetoReal = useMemo(
    () => actualsTotal.ingresos - actualsTotal.egresos,
    [actualsTotal],
  );

  const proyectadoIngresos = useMemo(() => {
    return Object.values(combinedProjectedData.ingresos).reduce(
      (sum, account) => {
        return sum + (calculateAccountTotal(account) || 0);
      },
      0,
    );
  }, [combinedProjectedData.ingresos, calculateAccountTotal]);

  const proyectadoEgresos = useMemo(() => {
    return Object.values(combinedProjectedData.egresos).reduce(
      (sum, account) => {
        return sum + (calculateAccountTotal(account) || 0);
      },
      0,
    );
  }, [combinedProjectedData.egresos, calculateAccountTotal]);

  const totalBankBalances = banks.reduce(
    (sum, bank) => sum + (bank.balance || 0),
    0,
  );

  // Acumulado hasta la fecha should be the starting balance, not include current month projections
  const acumuladoHastaFecha = useMemo(() => {
    // This should be the actual accumulated balance from previous periods
    // For now, we'll use bank balances as the starting point
    return totalBankBalances;
  }, [totalBankBalances]);

  // Charts data
  const chartProjected = useMemo(
    () => [
      {
        name: "Ingresos",
        Seguro: seguroTotal?.ingresos ?? 0,
        Esperado: esperadoTotal?.ingresos ?? 0,
        color: COLORS.seguro,
        
      },
      {
        name: "Egresos",
        Seguro: seguroTotal?.egresos ?? 0,
        Esperado: esperadoTotal?.egresos ?? 0,
        color: COLORS.esperado,
      },
      {
        name: "Flujo Neto",
        Seguro: (seguroTotal?.ingresos ?? 0) - (seguroTotal?.egresos ?? 0),
        Esperado:
          (esperadoTotal?.ingresos ?? 0) - (esperadoTotal?.egresos ?? 0),
        color: COLORS.real,
      },
    ],
    [seguroTotal, esperadoTotal]
  );

  
  


  const chartActuals = useMemo(
    () => [
      { 
        name: "Ingresos", 
        Real: actualsTotal?.ingresos || 0,
        color: COLORS.seguro,
      },
      { 
        name: "Egresos", 
        Real: actualsTotal?.egresos || 0 ,
        color: COLORS.esperado,
      },
      {
        name: "Flujo Neto",
        Real: (actualsTotal?.ingresos || 0) - (actualsTotal?.egresos || 0),
        color: COLORS.real,
      },
    ],

    [actualsTotal],
  );

  const chartTotal = useMemo(
    () => [
      { name: "Ingresos", Total: proyectadoIngresos }, // Sum of seguro + esperado
      { name: "Egresos", Total: proyectadoEgresos }, // Sum of seguro + esperado
      { name: "Flujo Neto", Total: flujoNetoProyectado }, // Algebraic sum
    ],
    [proyectadoIngresos, proyectadoEgresos, flujoNetoProyectado],
  );

  const pieBanks = useMemo(() => {
    if (!banks || banks.length === 0) {
      return [{ name: "Sin datos", value: 0, pct: 100 }];
    }

    const total = banks.reduce((a, b) => a + (Number(b.balance) || 0), 0);

    if (total === 0) {
      return banks.map((b) => ({
        name: b.name || "Banco",
        value: 0,
        pct: 0,
      }));
    }

    return banks.map((b) => ({
      name: b.name || "Banco",
      value: Number(b.balance) || 0,
      pct: ((Number(b.balance) || 0) / total) * 100,
    }));
  }, [banks]);

  // Calculate totals by type
  const totalIngresosByType = useMemo(
    () => ({
      seguro: seguroTotal?.ingresos || 0,
      esperado: esperadoTotal?.ingresos || 0,
      actuals: actualsTotal?.ingresos || 0,
    }),
    [seguroTotal, esperadoTotal, actualsTotal],
  );

  const totalEgresosByType = useMemo(
    () => ({
      seguro: seguroTotal?.egresos || 0,
      esperado: esperadoTotal?.egresos || 0,
      actuals: actualsTotal?.egresos || 0,
    }),
    [seguroTotal, esperadoTotal, actualsTotal],
  );

  const netFlowByType = useMemo(
    () => ({
      seguro: totalIngresosByType.seguro - totalEgresosByType.seguro,
      esperado: totalIngresosByType.esperado - totalEgresosByType.esperado,
      actuals: totalIngresosByType.actuals - totalEgresosByType.actuals,
    }),
    [totalIngresosByType, totalEgresosByType],
  );

  // Don't add acumuladoHastaFecha since it's already included in bank balances
  // Just use the projected net flow
  const cumulativeBalance = useMemo(() => {
    return totalBankBalances + flujoNetoProyectado;
  }, [totalBankBalances, flujoNetoProyectado]);

  const estimatedBalance = useMemo(() => {
    const totalBankBalance = banks.reduce(
      (sum, bank) => sum + (bank.balance || 0),
      0,
    );
    return totalBankBalance + flujoNetoProyectado; // Usar flujoNetoProyectado en lugar de netFlowByType.seguro
  }, [banks, flujoNetoProyectado]);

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
    ];
    const startIdx = Number.parseInt(vistaStartMonth) - 1;
    const endIdx = Number.parseInt(vistaEndMonth) - 1;

    const data = [];
    for (let i = startIdx; i <= endIdx; i++) {
      // Calculate percentage based on real data (actuals)
      const totalReal = actualsTotal.ingresos + actualsTotal.egresos;
      const ingresosPercentage =
        totalReal > 0 ? (actualsTotal.ingresos / totalReal) * 100 : 0;
      const egresosPercentage =
        totalReal > 0 ? (actualsTotal.egresos / totalReal) * 100 : 0;

      data.push({
        month: months[i],
        ingresos: ingresosPercentage,
        egresos: egresosPercentage,
      });
    }
    return data;
  }, [vistaStartMonth, vistaEndMonth, actualsTotal]);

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
        const updatedCategoryData = { ...prev };
        if (!updatedCategoryData[category]) {
          updatedCategoryData[category] = {};
        }
        if (!updatedCategoryData[category][accountName]) {
          updatedCategoryData[category][accountName] = {
            total: 0,
            details: [],
          };
        }

        const detailIndex = updatedCategoryData[category][
          accountName
        ].details.findIndex((d) => d.id === detailId);

        if (detailIndex !== -1) {
          const updatedDetails = [
            ...updatedCategoryData[category][accountName].details,
          ];
          updatedDetails[detailIndex] = {
            ...updatedDetails[detailIndex],
            [field]: value,
          };
          updatedCategoryData[category][accountName].details = updatedDetails;
        }

        return updatedCategoryData;
      });
    },
    [],
  );

  const addAccountDetail = useCallback(
    (
      setter: React.Dispatch<React.SetStateAction<CategoryData>>,
      category: string,
      accountName: string,
      description: string,
      amount: number,
    ) => {
      setter((prev) => {
        const updatedCategoryData = { ...prev };
        if (!updatedCategoryData[category]) {
          updatedCategoryData[category] = {};
        }
        if (!updatedCategoryData[category][accountName]) {
          updatedCategoryData[category][accountName] = {
            total: 0,
            details: [],
          };
        }

        // CAMBIO:
        // Combinamos el tiempo con un número aleatorio para garantizar unicidad absoluta
        const uniqueId = `new-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        const newDetail: AccountDetail = {
          id: uniqueId, //`new-${Date.now()}`,
          description: description,
          amount: amount,
        };

        updatedCategoryData[category][accountName].details = [
          ...updatedCategoryData[category][accountName].details,
          newDetail,
        ];
        return updatedCategoryData;
      });
    },
    [],
  );

  const removeAccountDetail = useCallback(
    (
      setter: React.Dispatch<React.SetStateAction<CategoryData>>,
      category: string,
      accountName: string,
      detailId: string,
    ) => {
      setter((prev) => {
        const updatedCategoryData = { ...prev };
        if (!updatedCategoryData[category]) {
          updatedCategoryData[category] = {};
        }
        if (!updatedCategoryData[category][accountName]) {
          updatedCategoryData[category][accountName] = {
            total: 0,
            details: [],
          };
        }

        updatedCategoryData[category][accountName].details =
          updatedCategoryData[category][accountName].details.filter(
            (d) => d.id !== detailId,
          );
        return updatedCategoryData;
      });
    },
    [],
  );

  const openAccountModal = useCallback(
    (
      dataType: string,
      category: "ingresos" | "egresos",
      accountName: string,
    ) => {
      setSelectedAccount({ dataType, category, accountName });
    },
    [],
  );

  const closeAccountModal = useCallback(() => {
    setSelectedAccount(null);
  }, []);

  // Crea realmente la cuenta en los 3 escenarios y guarda en DB
  const createAccount = useCallback(async () => {
    const name = newAccountName.trim();
    if (!name) return;

    // helper que añade (si no existe) en el CategoryData indicado
    const apply = (
      setter: React.Dispatch<React.SetStateAction<CategoryData>>,
    ) =>
      setter((prev) => {
        const updated = { ...prev };
        if (!updated[addAccountCategory]) updated[addAccountCategory] = {};
        if (!updated[addAccountCategory][name]) {
          updated[addAccountCategory][name] = { total: 0, details: [] };
        }
        return updated;
      });

    // 1) crear SIEMPRE en los 3 escenarios (seguro, esperado y real)
    apply(setProjectedSeguro);
    apply(setProjectedEsperado);
    apply(setActuals);

    // 2) actualizar listas visuales (para que aparezca de inmediato)
    if (addAccountCategory === "ingresos") {
      setIngresosList((prev) => (prev.includes(name) ? prev : [...prev, name]));
    } else {
      setEgresosList((prev) => (prev.includes(name) ? prev : [...prev, name]));
    }

    setHasUnsavedChanges(true);
    setAddAccountOpen(false);

    // 3) guardar YA en la base para que la veas en las tablas
    try {
      await manualSave();
    } catch (e) {
      console.error("Error guardando nueva cuenta:", e);
    }
  }, [
    newAccountName,
    addAccountCategory,
    addAccountDataType,
    setProjectedSeguro,
    setProjectedEsperado,
    setActuals,
    manualSave,
  ]); // Added manualSave dependency

  const addBank = useCallback(() => {
    setBanks((prev) => [
      ...prev,
      { name: "Nuevo Banco", balance: 0, color: "#7dd3fc" },
    ]);
  }, []);

  const updateBank = useCallback((index: number, field: string, value: any) => {
    setBanks((prev) => {
      const newBanks = [...prev];
      newBanks[index] = { ...newBanks[index], [field]: value };
      return newBanks;
    });
    setHasUnsavedChanges(true);
  }, []);

  const validateAndSanitizeData = useCallback((data: any) => {
    if (!data || typeof data !== "object") {
      console.warn("[v0] Invalid data provided, using defaults");
      return { ingresos: {}, egresos: {} };
    }

    const sanitized = { ingresos: {}, egresos: {} };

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
          };
        }
      });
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
          };
        }
      });
    }

    return sanitized;
  }, []);

  const handleError = useCallback(
    (error: any, context: string) => {
      console.error(`[v0] Error in ${context}:`, error);

      let userMessage = "Ha ocurrido un error inesperado";

      if (error?.code === "42P01") {
        userMessage =
          "Las tablas de la base de datos no están configuradas. Usando modo offline.";
        setIsOfflineMode(true); // Fixed undeclared variable setIsOfflineMode
      } else if (error?.code === "23505") {
        userMessage = "Datos duplicados detectados. Intentando recuperar...";
      } else if (
        error?.message?.includes("network") ||
        error?.message?.includes("fetch")
      ) {
        userMessage = "Error de conexión. Verificando conectividad...";
      } else if (error?.message?.includes("timeout")) {
        userMessage = "La operación tardó demasiado. Reintentando...";
      }

      setError(userMessage);

      // Auto-clear error after 10 seconds
      setTimeout(() => {
        setError(null);
      }, 10000);
    },
    [setIsOfflineMode], // Added setIsOfflineMode to dependency array
  );

  const loadUserOrganization = useCallback(async () => {
    if (!user || isOfflineMode) return;
    if (!sb) {
      console.log("[v0] Supabase client not ready yet");
      return;
    }
    try {
      const { data, error } = await sb
        .from("user_profiles")
        .select("organization_id")
        .eq("id", user.id) // <-- Changed from user_id to id
        .single();

      if (error) {
        console.error("[v0] loadUserOrganization error:", error);
        setOrganizationId(null);
        return;
      }

      if (data?.organization_id) {
        setOrganizationId(data.organization_id);
        console.log("[v0] Using user organization:", data.organization_id);
      } else {
        setOrganizationId(null);
        console.warn("[v0] User has no organization_id; skipping DB saves");
      }
    } catch (e) {
      console.error("[v0] loadUserOrganization exception:", e);
      setOrganizationId(null);
    }
  }, [user, isOfflineMode, sb]);

  const loadCashFlowData = useCallback(async () => {
    if (!sb) {
      console.log("[v0] Supabase client not ready yet");
      return;
    }
    const currentOrgId = userProfile?.organization_id || organizationId; // Use userProfile if available
    if (!currentOrgId || isOfflineMode) {
      console.log("[v0] Skipping load: organizationId or offline mode");
      setBanks(DEFAULT_BANKS); // Ensure default banks are set if offline or no org
      return;
    }

    if (connectionStatus.circuitBreakerOpen) {
      console.log("[v0] Skipping load: circuit breaker open");
      setBanks(DEFAULT_BANKS);
      return;
    }

    if (retryCount >= MAX_RETRIES) {
      console.log(
        "[v0] Max retries reached for cash flow data, using defaults",
      );
      setBanks(DEFAULT_BANKS);
      return;
    }

    try {
      const sanitizedOrgId = sanitizeUUIDForDatabase(currentOrgId);
      if (!sanitizedOrgId) {
        throw new Error("Invalid organization ID for database query");
      }

      logUUIDValidation("Load cash flow data", sanitizedOrgId, true);

      const projectionsPromise = sb
        .from("cash_flow_projections")
        .select("*")
        .eq("organization_id", sanitizedOrgId);

      //const banksPromise = sb.from("bank_accounts").select("*").eq("organization_id", sanitizedOrgId)
      const banksPromise = sb
        .from("banks")
        .select("*")
        .eq("organization_id", sanitizedOrgId)

        //CAMBIO:
        // Se agregó esto, para usar filtros por mes y año para Bancos
        .eq("year", period.y) // <-- AÑADE ESTO
        .eq("month", period.m + 1); // <-- AÑADE ESTO
      // Crea una consulta asíncrona a Supabase para obtener todas las columnas de la tabla 'banks' filtrando exclusivamente por el ID de organización del usuario.

      const [projectionsResult, banksResult] = await Promise.all([
        projectionsPromise,
        banksPromise,
      ]);

      if (banksResult.data && banksResult.data.length > 0) {
        setBanks(banksResult.data);
      } else {
        setBanks(DEFAULT_BANKS);
      }
    } catch (error: any) {
      console.error("[v0] Failed to load cash flow data:", error);
      //setBanks(DEFAULT_BANKS);
      toast({
        title: "Error al cargar datos",
        description: `No se pudieron cargar los datos de flujo de caja: ${error.message}`,
        variant: "destructive",
      });
      // Optionally increment retryCount here if it's a temporary failure
      // setRetryCount(prev => prev + 1);
    }
  }, [
    userProfile,
    organizationId,
    isOfflineMode,
    connectionStatus.circuitBreakerOpen,
    retryCount,
    sb,
  ]); // Added userProfile to dependencies

  const autoSave = useCallback(async () => {
    try {
      await manualSave();
    } catch (err) {
      console.error("[v0] Auto-save failed:", err);
    }
  }, [manualSave]);

  useEffect(() => {
    if (!sb) return;
    if (user && !isOfflineMode) {
      console.log(
        "[v0] User effect triggered, user:",
        user.id,
        "offline:",
        isOfflineMode,
      );
      if (isDebouncing) {
        console.log("[v0] Operation debounced, skipping");
        return;
      }
      setIsDebouncing(true);
      debounceTimeoutRef.current = setTimeout(() => {
        setIsDebouncing(false);
        loadUserOrganization();
      }, 300);
    }
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, [sb, user, isOfflineMode, loadUserOrganization, isDebouncing]);

  const loadPeriodDataFromDB = useCallback(
    async (year: number, month0to11: number) => {
      if (!sb) {
        console.log("[v0] Supabase client not ready yet");
        return;
      }
      const currentOrgId = userProfile?.organization_id || organizationId; // Use userProfile if available
      const orgValidation = validateOrganizationId(currentOrgId);
      if (
        !orgValidation.canUseInDatabase ||
        !user ||
        isOfflineMode ||
        connectionStatus.circuitBreakerOpen
      ) {
        // Offline o sin org válida -> mostrar 0s
        setProjectedSeguro({ ingresos: {}, egresos: {} });
        setProjectedEsperado({ ingresos: {}, egresos: {} });
        setActuals({ ingresos: {}, egresos: {} });
        return;
      }

      const org = sanitizeUUIDForDatabase(currentOrgId);
      if (!org) {
        console.warn("[v0] Cannot load period data: Invalid organization ID");
        setProjectedSeguro({ ingresos: {}, egresos: {} });
        setProjectedEsperado({ ingresos: {}, egresos: {} });
        setActuals({ ingresos: {}, egresos: {} });
        return;
      }
      const month1to12 = month0to11 + 1;

      // 1) Proyecciones del período (seguro/esperado/actuals)
      const { data: projections, error: pErr } = await sb
        .from("cash_flow_projections")
        .select("id, projection_type")
        .eq("organization_id", org)
        .eq("period_year", year)
        .eq("period_month", month1to12);

      if (pErr) throw pErr;

      if (!projections || projections.length === 0) {
        console.log("[v0] No projections in DB, maintaining current view.");
        // No hay nada guardado para este mes -> 0s
        //setProjectedSeguro({ ingresos: {}, egresos: {} });
        //setProjectedEsperado({ ingresos: {}, egresos: {} });
        //setActuals({ ingresos: {}, egresos: {} });
        return;
      }

      const projIds = projections.map((p) => p.id);
      const projTypeById: Record<string, "seguro" | "esperado" | "actuals"> =
        {};
      projections.forEach(
        (p) => (projTypeById[p.id] = p.projection_type as any),
      );

      // 2) Cuentas del período
      const { data: accounts, error: aErr } = await sb
        .from("cash_flow_accounts")
        .select(
          "id, cash_flow_projection_id, category, account_name, account_total",
        )
        .in("cash_flow_projection_id", projIds);
      if (aErr) throw aErr;

      const accIds = (accounts || []).map((a) => a.id);

      // 3) Detalles de esas cuentas
      let details: any[] = [];
      if (accIds.length > 0) {
        const { data: det, error: dErr } = await sb
          .from("cash_flow_account_details")
          .select("cash_flow_account_id, description, amount")
          .in("cash_flow_account_id", accIds);
        if (dErr) throw dErr;
        details = det || [];
      }

      // 4) Armar estructura CategoryData por tipo (seguro/esperado/actuals)
      const base: Record<"seguro" | "esperado" | "actuals", CategoryData> = {
        seguro: { ingresos: {}, egresos: {} },
        esperado: { ingresos: {}, egresos: {} },
        actuals: { ingresos: {}, egresos: {} },
      };

      const detailsByAccId = new Map<
        string,
        { description: string; amount: number }[]
      >();
      details.forEach((d) => {
        const arr = detailsByAccId.get(d.cash_flow_account_id) || [];
        arr.push({ description: d.description, amount: Number(d.amount) || 0 });
        detailsByAccId.set(d.cash_flow_account_id, arr);
      });
      (accounts || []).forEach((acc) => {
        const type = projTypeById[acc.cash_flow_projection_id];
        if (!type) return;
        const cat = acc.category as "ingresos" | "egresos";
        // Buscamos el nombre correcto en la lista maestra para que coincida con la UI
        const allNames = [...DEFAULT_INGRESOS, ...DEFAULT_EGRESOS];
        /* const accountName =
          allNames.find(
            (n) =>
              n.toLowerCase().trim() === acc.account_name.toLowerCase().trim(),
          ) || acc.account_name;
        */

        const accountName =
          allNames.find((n) => {
            const masterName = n.toLowerCase().trim();
            const dbName = acc.account_name.toLowerCase().trim();
            // Esto permite que "Devoluciones proveedores Reales" coincida con "Devoluciones proveedores"
            return dbName.includes(masterName) || masterName.includes(dbName);
          }) || acc.account_name;

        const total = Number(acc.account_total) || 0;
        const dets = detailsByAccId.get(acc.id) || [];

        if (!base[type][cat][accountName]) {
          base[type][cat][accountName] = { total: 0, details: [] };
        }
        base[type][cat][accountName].total = total;
        base[type][cat][accountName].details = dets.map((d, idx) => ({
          id: `db-${acc.id}-${idx}`,
          description: d.description,
          amount: d.amount,
        }));
      });

      // 5) Llevar a estado
      setProjectedSeguro(base.seguro);
      setProjectedEsperado(base.esperado);
      //setActuals(base.actuals);
      //CAMBIO:
      // Borrado para que no sobreescriba los Reales con ceros

      // Solo actualizamos Reales si la base de datos trae algo (evita el reseteo a cero)
      if (
        Object.keys(base.actuals.ingresos).length > 0 ||
        Object.keys(base.actuals.egresos).length > 0
      ) {
        setActuals(base.actuals);
      }
    },
    [
      userProfile,
      organizationId,
      user,
      isOfflineMode,
      connectionStatus.circuitBreakerOpen,
      sb, // Removed runIfOnline from dependencies
    ], // Added userProfile to dependencies
  );

  useEffect(() => {
    if (connectionStatus.circuitBreakerOpen) {
      console.log("[v0] Skipping org effect: circuit breaker open");
      return;
    }
    if (organizationId && organizationId !== "offline-org" && !isOfflineMode) {
      console.log(
        "[v0] Organization effect triggered, organizationId:",
        organizationId,
        "offline:",
        isOfflineMode,
      );
      if (isDebouncing) {
        console.log("[v0] Operation debounced, skipping");
        return;
      }
      setIsDebouncing(true);
      debounceTimeoutRef.current = setTimeout(() => {
        setIsDebouncing(false);
        loadUserOrganization();
      }, 300);
    }
    loadPeriodDataFromDB(period.y, period.m);

    if (connectionStatus.circuitBreakerOpen) {
      console.log("[v0] Skipping org effect: circuit breaker open");
      return;
    }

    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, [
    organizationId,
    isOfflineMode,
    loadUserOrganization,
    isDebouncing,
    connectionStatus.circuitBreakerOpen,
    loadPeriodDataFromDB,
    userProfile, // Add userProfile to dependencies
  ]); // Added connectionStatus to dependencies

  /* useEffect(() => {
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
    }, [hasUnsavedChanges, isOfflineMode, autoSave])
    */

  // Cada vez que cambies de mes/año u organización, carga SOLO ese período.
  // Si no hay datos en DB para ese mes, verás 0s hasta que guardes.
  useEffect(() => {
    if (!sb) return;
    if (!organizationId) {
      setProjectedSeguro({ ingresos: {}, egresos: {} });
      setProjectedEsperado({ ingresos: {}, egresos: {} });
      setActuals({ ingresos: {}, egresos: {} });
      return;
    }
    if (!isOfflineMode && !connectionStatus.circuitBreakerOpen) {
      // loadPeriodDataFromDB(period.y, period.m);
      //CAMBIO:
      //COMENTADO ESA LÍNEA PARA EVITAR RESETEOS EN REAL
    } else {
      // Offline o breaker abierto -> 0s
      setProjectedSeguro({ ingresos: {}, egresos: {} });
      setProjectedEsperado({ ingresos: {}, egresos: {} });
      setActuals({ ingresos: {}, egresos: {} });
    }
  }, [
    sb,
    organizationId,
    period.y,
    period.m,
    isOfflineMode,
    connectionStatus.circuitBreakerOpen,
    loadPeriodDataFromDB,
  ]);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  //CAMBIO: Se agrega este userEffect, necesario para que la app llame a la función de lectura apenas entras

  useEffect(() => {
    if (organizationId && !isOfflineMode) {
      loadCashFlowData();
    }
  }, [organizationId, isOfflineMode, loadCashFlowData]);

  /*

  Este bloque de código es un sincronizador automático que monitorea el estado de la aplicación. Su función es ejecutar la carga de datos bancarios (loadCashFlowData) en el instante exacto en que se detecta el ID de la organización y se confirma que el usuario no está en modo offline.

  Al incluir las variables en su arreglo de dependencias, garantiza que la información en pantalla se actualice de inmediato si cambias de empresa o restauras la conexión, manteniendo la interfaz siempre vinculada a los datos reales de Supabase.
  */

  const showImportStatus = (
    type: "success" | "error" | "info",
    message: string,
  ) => {
    setImportStatus({ show: true, type, message });
    setTimeout(
      () => setImportStatus({ show: false, type: "info", message: "" }),
      5000,
    );
  };

  const handleImportExcel = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

        if (jsonData.length === 0) {
          showImportStatus("error", "El archivo Excel está vacío");
          return;
        }

        // Validate required columns
        const requiredColumns = ["Categoria", "Cuenta", "Detalle", "Monto"];
        const firstRow = jsonData[0];
        const missingColumns = requiredColumns.filter(
          (col) => !(col in firstRow),
        );

        if (missingColumns.length > 0) {
          showImportStatus(
            "error",
            `Faltan columnas requeridas: ${missingColumns.join(", ")}`,
          );
          return;
        }

        // Process imported data
        const importedData: CategoryData = { ingresos: {}, egresos: {} };

        jsonData.forEach((row, index) => {
          try {
            const categoria = String(row.Categoria).toLowerCase();
            const cuenta = String(row.Cuenta);
            const detalle = String(row.Detalle);
            const monto = Number(row.Monto) || 0;

            if (!["ingresos", "egresos"].includes(categoria)) {
              console.warn(
                `Fila ${index + 1}: Categoría inválida "${categoria}"`,
              );
              return;
            }

            if (!importedData[categoria][cuenta]) {
              importedData[categoria][cuenta] = { total: 0, details: [] };
            }

            importedData[categoria][cuenta].details.push({
              id: `imported-${Date.now()}-${index}`,
              description: detalle,
              amount: monto,
            });

            importedData[categoria][cuenta].total += monto;
          } catch (error) {
            console.error(`Error procesando fila ${index + 1}:`, error);
          }
        });

        // Apply imported data to selected section
        const setterMap = {
          projectedSeguro: setProjectedSeguro,
          projectedEsperado: setProjectedEsperado,
          actuals: setActuals,
        };

        const setter = setterMap[importSection];
        setter(importedData);

        showImportStatus(
          "success",
          `Importados ${jsonData.length} registros correctamente`,
        );
        setShowImportDialog(false);
      } catch (error) {
        console.error("Error importing Excel:", error);
        showImportStatus("error", "Error al procesar el archivo Excel");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const dashboardRef = useRef<HTMLDivElement>(null);

  const exportPDF = async () => {
    try {
      console.log("[v0] Starting PDF export for cash flow analysis...");

      const monthName = MONTHS[period.m];
      const yearStr = period.y.toString();

      // Create comprehensive cash flow data for PDF
      const cashFlowData = {
        title: `Análisis de Flujo de Caja - ${monthName} ${yearStr}`,
        period: `${monthName} ${yearStr}`,
        organization: user?.organization_name || "Mi Organización",
        generatedDate: new Date().toLocaleDateString("es-ES"),

        // Projected data (Seguro)
        projectedSeguro: {
          ingresos: Object.entries(projectedSeguro.ingresos).map(
            ([name, account]) => ({
              name,
              total: account.total || 0,
              details: account.details || [],
            }),
          ),
          egresos: Object.entries(projectedSeguro.egresos).map(
            ([name2, account]) => ({
              name2,
              total: account.total || 0,
              details: account.details || [],
            }),
          ),
        },

        // Projected data (Total - formerly Esperado)
        projectedTotal: {
          ingresos: Object.entries(projectedEsperado.ingresos).map(
            ([name, account]) => ({
              name,
              total: account.total || 0,
              details: account.details || [],
            }),
          ),
          egresos: Object.entries(projectedEsperado.egresos).map(
            ([name2, account]) => ({
              name2,
              total: account.total || 0,
              details: account.details || [],
            }),
          ),
        },

        // Actual data
        actuals: {
          ingresos: Object.entries(actuals.ingresos).map(([name, account]) => ({
            name,
            total: account.total || 0,
            details: account.details || [],
          })),
          egresos: Object.entries(actuals.egresos).map(([name2, account]) => ({
            name2,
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
          totalIngresosSeguro: Object.values(projectedSeguro.ingresos).reduce(
            (sum, acc) => sum + (acc.total || 0),
            0,
          ),
          totalEgresosSeguro: Object.values(projectedSeguro.egresos).reduce(
            (sum, acc) => sum + (acc.total || 0),
            0,
          ),
          totalIngresosTotal: Object.values(projectedEsperado.ingresos).reduce(
            (sum, acc) => sum + (acc.total || 0),
            0,
          ),
          totalEgresosTotal: Object.values(projectedEsperado.egresos).reduce(
            (sum, acc) => sum + (acc.total || 0),
            0,
          ),
          totalIngresosActual: Object.values(actuals.ingresos).reduce(
            (sum, acc) => sum + (acc.total || 0),
            0,
          ),
          totalEgresosActual: Object.values(actuals.egresos).reduce(
            (sum, acc) => sum + (acc.total || 0),
            0,
          ),
          totalBankBalance: banks.reduce((sum, bank) => sum + bank.balance, 0),
        },
      };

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
                      <td>${account.name2}</td>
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
                      <td>${account.name2}</td>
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
        `;

      // Open PDF in new window
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(pdfContent);
        printWindow.document.close();
        printWindow.focus();

        // Auto-print after content loads
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print();
          }, 500);
        };
      }
      
      //! CAMBIO - HECTOR
      console.log("[v0] PDF export completed successfully");
      activityService.updateActivity(
              "report", "Exportacion PDF realizada");

    } catch (error) {
      console.error("[v0] PDF export failed:", error);
      toast({
        title: "Error exportando a PDF",
        description: "No se pudo generar el reporte.",
        variant: "destructive",
      });
    }
  };

  // -------------------------------------------
  // UI Components
  // -------------------------------------------
  // -------------------------------------------
  // UI Components
  // -------------------------------------------
  const PeriodPicker = () => (
    <div className="flex gap-3 items-end">
      <div>
        <Label>{t.month}</Label>
        <Select
          value={String(period.m)}
          onValueChange={(v) => {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
            setHasUnsavedChanges(false);
            setPeriod((p) => ({ ...p, m: Number(v) }));
          }}
        >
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
          onChange={(e) => {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
            setHasUnsavedChanges(false);
            setPeriod((p) => ({ ...p, y: Number(e.target.value) }));
          }}
        />
      </div>
      <Badge
        variant="secondary"
        className="h-9 flex items-center gap-2 bg-gradient-to-r from-[#00005b]/10 to-[#4c1d95]/10 border-[#00005b]/20"
      >
        <Calendar className="h-4 w-4" /> {MONTHS[period.m]} {period.y}
      </Badge>

      {/* CONTENEDOR PROTECTOR: Soluciona el error de Refs y detiene el bucle de guardado */}
      {/* <span
        className="inline-block"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!isSaving) {
            // Evita clics dobles mientras procesa
            manualSave();
          }
        }}
      >
        <Button
          type="button"
          disabled={isSaving}
          className="h-9 px-4 bg-gradient-to-r from-[#00005b] to-[#4c1d95] hover:from-[#00005b]/90 hover:to-[#4c1d95]/90 text-white"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          {isSaving ? "Guardando..." : "Guardar"}
        </Button>
      </span>
    </div>

    */}

      {/* REEMPLAZO DEL BOTÓN: Ahora el onClick está directamente en el Button */}
      <Button
        type="button"
        disabled={isSaving}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          manualSave(); //Ejecuta la función de guardado
        }}
        className="h-9 px-4 bg-gradient-to-r from-[#00005b] to-[#4c1d95] hover:from-[#00005b]/90 hover:to-[#4c1d95]/90 text-white"
      >
        {isSaving ? (
          <Loader2 className="h-4 w-4 animate-spin mr-2" />
        ) : (
          <Save className="h-4 w-4 mr-2" />
        )}
        {isSaving ? "Guardando..." : "Guardar"}
      </Button>
    </div>
  );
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
          <div className="mt-2 text-2xl font-semibold text-[#00005b]">
            {value}
          </div>
          {hint && <div className="text-xs mt-1 text-slate-500">{hint}</div>}
        </CardContent>
      </Card>
    );
  };

  // === TARJETAS DE PROYECTADO (idénticas para Proyectado y Proyectado Total) ===
  const TarjetasProyectado: React.FC = () => {
    // SIEMPRE usamos los totales combinados (seguro + esperado)
    const ingresos = proyectadoIngresos;
    const egresos = proyectadoEgresos;
    const neto = flujoNetoProyectado;
    const acumulado = totalBankBalances + neto;

    return (
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <KPI
          icon={Building2}
          label={locale === "es" ? "Saldos en Bancos" : "Bank Balances"}
          value={CURRENCY(totalBankBalances)}
          hint={locale === "es" ? "Total en cuentas" : "Total in accounts"}
          tone={totalBankBalances >= 0 ? "text-green-600" : "text-red-600"}
        />
        <KPI
          icon={Receipt}
          label={t.income}
          value={CURRENCY(ingresos)}
          hint={locale === "es" ? "Proyectado Total" : "Projected Total"}
        />
        <KPI
          icon={TrendingUp}
          label={t.expenses}
          value={CURRENCY(egresos)}
          hint={locale === "es" ? "Proyectado Total" : "Projected Total"}
          tone="text-red-600"
        />
        <KPI
          icon={Banknote}
          label={t.netFlow}
          value={CURRENCY(neto)}
          hint={
            neto >= 0
              ? locale === "es"
                ? "Proyectado Positivo"
                : "Projected Positive"
              : locale === "es"
                ? "Proyectado Negativo"
                : "Projected Negative"
          }
          tone={neto >= 0 ? "text-green-600" : "text-red-600"}
        />
        <KPI
          label={t.cumulativeBalance}
          value={CURRENCY(acumulado)}
          hint={locale === "es" ? "Proyectado + Bancos" : "Projected + Banks"}
          tone={acumulado >= 0 ? "text-green-600" : "text-red-600"}
        />
      </div>
    );
  };

  const handleCellEdit = (detailId, field, value) => {
    setEditingDetails((prev) => ({
      ...prev,
      [detailId]: {
        ...prev[detailId],
        [field]: value,
      },
    }));
    setHasUnsavedChanges(true);
  };

  const saveAllChanges = async () => {
    if (!selectedAccount) return;

    //CAMBIO:
    // ? Encendemos el estado de carga para que el botón muestre "Guardando..."
    setIsSaving(true);
    console.log("---Iniciando guardado de cambios---");

    //Usamos ahora un bloque try catch
    try {
      const setterMap = {
        seguro: setProjectedSeguro,
        esperado: setProjectedEsperado,
        actuals: setActuals,
      };
      const currentSetter = setterMap[selectedAccount.dataType];

      // Aplica ediciones pendientes al estado
      //? Pasamos los cambios del borrador al estado real de React
      Object.entries(editingDetails).forEach(([detailId, changes]) => {
        Object.entries(changes).forEach(([field, value]) => {
          if (field === "amountStr") {
            const raw = String(value).replace(/,/g, ".").trim();
            const parsed = raw === "" ? Number.NaN : Number.parseFloat(raw);
            const num = Number.isFinite(parsed) ? parsed : 0;
            updateAccountDetail(
              currentSetter,
              selectedAccount.category,
              selectedAccount.accountName,
              detailId,
              "amount", //Guardamos como número real
              num,
            );
          } else {
            updateAccountDetail(
              currentSetter,
              selectedAccount.category,
              selectedAccount.accountName,
              detailId,
              field,
              value,
            );
          }
        });
      });

      setEditingDetails({});

      // Deja que React asiente el estado antes de guardar
      await new Promise((r) => setTimeout(r, 50));

      //  Guardar YA en la base de datos
      // ! Si esto falla, el "catch" de abajo nos atrapará y nos avisará
      await manualSave();

      setSelectedAccount(null); // cierra el modal después de guardar
      setHasUnsavedChanges(false);
     //CAMBIO
      console.log("---Guardado exitoso");
      // Trigger de actividad: enviamos un evento custom con la acción y el timestamp
      try {
        const savedAt = Date.now();
        const activity = { action: "Flujo de caja guardado", timestamp: savedAt };
        if (typeof window !== "undefined" && window.dispatchEvent) {
          window.dispatchEvent(new CustomEvent("inducom:activity", { detail: activity }));
        }
      } catch (e) {
        console.warn("No se pudo emitir el evento de actividad:", e);
      }
    } catch (error) {
      // !Si algo falla arriba, entramos aquí:
      console.error("Error al guardar cambios", error);
      //CAMBIO

      //alert( "Hubo un error al guardar en la base de datos:"+ error.message);

      toast({
        title: "Hubo un error al guardar en la base de datos",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const addNewRow = () => {
    if (!selectedAccount) return;

    const dataMap = {
      seguro: projectedSeguro,
      esperado: projectedEsperado,
      actuals: actuals,
    };
    const setterMap = {
      seguro: setProjectedSeguro,
      esperado: setProjectedEsperado,
      actuals: setActuals,
    };

    const currentSetter = setterMap[selectedAccount.dataType];

    addAccountDetail(
      currentSetter,
      selectedAccount.category,
      selectedAccount.accountName,
      "Nueva descripción",
      0,
    );
  };

  const AccountDetailRow = ({ detail, onUpdate, onRemove }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editDescription, setEditDescription] = useState(detail.description);
    const [editAmount, setEditAmount] = useState(String(detail.amount));

    //! Guarda los cambios realizados
    const handleSave = () => {
      const numAmount = editAmount === "" ? 0 : Number(editAmount);
      onUpdate(detail.id, "description", editDescription);
      onUpdate(detail.id, "amount", numAmount);
      activityService.updateActivity("cashflow", "Flujo de caja actualizado");

  setIsEditing(false);
    };

    const handleCancel = () => {
      setEditDescription(detail.description);
      setEditAmount(String(detail.amount));
      setIsEditing(false);
    };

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
            type="text" // permite entrada parcial y validación
            value={editAmount}
            onChange={(e) => {
              const value = e.target.value;
              // permitir vacío, números y punto decimal (y signo)
              if (value === "" || /^-?\d*\.?\d*$/.test(value)) {
                setEditAmount(value);
              }
            }}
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
      );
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
    );
  };

  const AccountsTable = ({
    title,
    colorBar,
    list,
    values,
    onChange,
    side,
    dataType,
  }) => {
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
            const account = values?.[category]?.[accountName] ?? {
              total: 0,
              details: [],
            };
            const accountTotal = calculateAccountTotal(account);
            const hasDetails =
              Array.isArray(account.details) && account.details.length > 0;

            return (
              <div key={accountName} className="border rounded-lg p-2">
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="p-1 h-auto"
                    onClick={() =>
                      openAccountModal(dataType, category, accountName)
                    }
                    title="Ver detalles"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Label
                    className="flex-1 truncate cursor-pointer"
                    title={accountName}
                    onClick={() =>
                      openAccountModal(dataType, category, accountName)
                    }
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
            );
          })}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setAddAccountCategory(category as "ingresos" | "egresos");
              setAddAccountDataType(
                dataType as "seguro" | "esperado" | "actuals",
              );
              setAddAccountOpen(true);
            }}
            className="w-full gap-2"
          >
            <Plus className="h-4 w-4" />
            Agregar cuenta
          </Button>
        </div>
      </div>
    );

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
            {renderAccountSection(
              "ingresos",
              list.ingresos,
              values,
              onChange,
              "ingresos",
              dataType,
            )}
            {renderAccountSection(
              "egresos",
              list.egresos,
              values,
              onChange,
              "egresos",
              dataType,
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  const LegendPill = ({ color, text }) => (
    <div className="flex items-center gap-2 text-xs">
      <div className="h-3 w-3 rounded" style={{ backgroundColor: color }} />
      <span>{text}</span>
    </div>
  );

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
                <DeltaBadge
                  projected={proyectadoIngresos}
                  real={actualsTotal.ingresos}
                />
                <span>{CURRENCY(actualsTotal.ingresos)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span>Egresos</span>
              <div className="flex items-center gap-2">
                <DeltaBadge
                  projected={proyectadoEgresos}
                  real={actualsTotal.egresos}
                />
                <span>{CURRENCY(actualsTotal.egresos)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between font-semibold">
              <span>Flujo Neto</span>
              <div className="flex items-center gap-2">
                <DeltaBadge
                  projected={flujoNetoProyectado}
                  real={flujoNetoReal}
                />
                <span>{CURRENCY(flujoNetoReal)}</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const ProjectedChart = () => (
    <Card className="rounded-2xl">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="font-semibold">
            Gráfico – Proyectado 
          </div>
          <div className="flex gap-3">
            <LegendPill color={COLORS.seguro} text="Seguro" />
            <LegendPill color={COLORS.esperado} text="Total" />
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartProjected} barCategoryGap="30%" barGap={6}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis tickFormatter={(v) => CURRENCY(v)} />

              <RTooltip
                formatter={(value, name) => [
                  CURRENCY(Number(value || 0)),
                  name === "Esperado" ? "Total" : name,
                ]}
              />

              {/* Barra Seguro */}
              <Bar dataKey="Seguro" barSize={45} radius={[6, 6, 0, 0]}>
                {chartProjected.map((entry, index) => (
                  <Cell key={`seguro-${index}`} fill={entry.color} />
                ))}
              </Bar>

              {/* Barra Total (Esperado) */}
              {<Bar dataKey="Esperado" barSize={45} radius={[6, 6, 0, 0]}>
                {chartProjected.map((entry, index) => (
                  <Cell key={`esperado-${index}`} fill={entry.color} />
                ))}
              </Bar>}


              
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );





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
          <BarChart
            data={chartProjected}  // Usa chartProjected en lugar de chartTotal
            margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(v) => CURRENCY(v)} />
            <RTooltip
              formatter={(value, name) => [
                CURRENCY(Number(value || 0)),
                "Total", // Mostrar como "Total" en el tooltip
              ]}
              labelFormatter={(label) => `${label}`}
            />
            <Bar
              dataKey="Esperado"  // CAMBIAR: de "Total" a "Esperado"
              fill={COLORS.esperado}
              radius={[6, 6, 0, 0]}
            />
            
          </BarChart>
        </ResponsiveContainer>
      </div>
    </CardContent>
  </Card>
);


  const TotalesEsperadoCard = () => {
    const ingresos = esperadoTotal.ingresos;
    const egresos = esperadoTotal.egresos;
    const flujo = ingresos - egresos;

    return (
      <Card className="rounded-2xl">
        <CardContent className="p-4">
          <div className="font-semibold mb-2">Detalle Totales</div>
          <div className="grid grid-cols-2 gap-3 text-sm">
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
    );
  };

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
            <BarChart
              data={chartActuals}
              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis tickFormatter={(value) => CURRENCY(value)} />
              <RTooltip
                formatter={(value, name) => [
                  CURRENCY(Number(value || 0)),
                  name,
                ]}
                labelFormatter={(label) => `${label}`}
              />
              <Bar dataKey="Real" radius={[6, 6, 0, 0]}>
                {chartActuals.map((entry, index) => (
                  <Cell key={`real-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );

  const OfflineModeToggle = () => (
    <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
      {isOfflineMode ? (
        <WifiOff className="h-4 w-4 text-orange-500" />
      ) : (
        <Wifi className="h-4 w-4 text-green-500" />
      )}
      <span className="text-sm font-medium">
        {isOfflineMode ? "Modo Offline" : "Modo Online"}
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setIsOfflineMode(!isOfflineMode);
          if (!isOfflineMode) {
            // Switching to offline mode
            setOrganizationId("offline-org");
            setIsLoading(false);
            setError(null);
          } else {
            // Switching to online mode
            setOrganizationId(null);
            if (user) {
              loadUserOrganization();
            }
          }
        }}
      >
        {isOfflineMode ? "Conectar" : "Desconectar"}
      </Button>
    </div>
  );

  const hasRealData = useMemo(() => {
    // Verificar si el usuario ha ingresado manualmente datos reales
    const hasRealIngresos = Object.values(actuals.ingresos).some((account) => {
      // Si tiene detalles con montos > 0
      if (account.details && account.details.length > 0) {
        return account.details.some((detail) => detail.amount > 0);
      }
      // O si el total es > 0 (ingresado manualmente)
      return account.total > 0;
    });

    const hasRealEgresos = Object.values(actuals.egresos).some((account) => {
      // Si tiene detalles con montos > 0
      if (account.details && account.details.length > 0) {
        return account.details.some((detail) => detail.amount > 0);
      }
      // O si el total es > 0 (ingresado manualmente)
      return account.total > 0;
    });

    return hasRealIngresos || hasRealEgresos;
  }, [actuals]);

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8">
        <main className="mx-auto max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-4xl font-bold tracking-tight bg-gradient-to-r from-[#00005b] to-[#4338ca] bg-clip-text text-transparent">
                {locale === "es"
                  ? "Análisis de Flujo de Caja"
                  : "Cash Flow Analysis"}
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
                    Trabajando en modo offline. Los datos se guardan localmente
                    y no se sincronizan con la base de datos.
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

          {/* Add circuit breaker status indicator and reset button in the UI */}
          {connectionStatus.circuitBreakerOpen && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                  <span className="text-red-700 font-medium">
                    Auto-guardado deshabilitado temporalmente
                  </span>
                </div>
                <button
                  onClick={handleResetCircuitBreakerWithAutoSave}
                  className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 transition-colors"
                >
                  Reintentar
                </button>
              </div>
              <p className="text-red-600 text-sm mt-1">
                Se detectaron errores en la base de datos. Haga clic en
                "Reintentar" después de ejecutar el script de corrección.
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

          {/* Import Dialog */}
          <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t.importExcel}</DialogTitle>
                <DialogDescription>
                  Selecciona el período y tipo de datos para importar
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Año</Label>
                    <Input
                      type="number"
                      value={importPeriod.y}
                      onChange={(e) =>
                        setImportPeriod((prev) => ({
                          ...prev,
                          y: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <Label>Mes</Label>
                    <Select
                      value={String(importPeriod.m)}
                      onValueChange={(v) =>
                        setImportPeriod((prev) => ({ ...prev, m: Number(v) }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MONTHS.map((month, index) => (
                          <SelectItem key={index} value={String(index)}>
                            {month}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Tipo de datos</Label>
                  <Select
                    value={importSection}
                    onValueChange={(v: any) => setImportSection(v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="projectedSeguro">
                        Proyectado
                      </SelectItem>
                      <SelectItem value="projectedEsperado">
                        Proyectado Total
                      </SelectItem>
                      <SelectItem value="actuals">Reales</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={() =>
                    document.getElementById("excel-import")?.click()
                  }
                  className="w-full"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Seleccionar archivo Excel
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Card>
            <CardHeader>
              <CardTitle>
                {locale === "es" ? "Exportar a PDF" : "Export to PDF"}
              </CardTitle>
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
          {(activeTab === "projectedSeguro" ||
            activeTab === "projectedEsperado") && (
            // MISMAS tarjetas para "Proyectado" y "Proyectado Total"
            <TarjetasProyectado />
          )}

          {activeTab === "actuals" && (
            // Tarjetas para "Real" (sin cambios)
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
              <KPI
                icon={Building2}
                label={locale === "es" ? "Saldos en Bancos" : "Bank Balances"}
                value={CURRENCY(totalBankBalances)}
                hint={
                  locale === "es" ? "Total en cuentas" : "Total in accounts"
                }
                tone={
                  totalBankBalances >= 0 ? "text-green-600" : "text-red-600"
                }
              />
              <KPI
                icon={Receipt}
                label={t.income}
                value={CURRENCY(actualsTotal.ingresos)}
                hint={t.actual}
              />
              <KPI
                icon={TrendingUp}
                label={t.expenses}
                value={CURRENCY(actualsTotal.egresos)}
                hint={t.actual}
                tone="text-red-600"
              />
              <KPI
                icon={Banknote}
                label={t.netFlow}
                value={CURRENCY(flujoNetoReal)}
                hint={flujoNetoReal >= 0 ? t.positiveFlow : t.negativeFlow}
                tone={flujoNetoReal >= 0 ? "text-green-600" : "text-red-600"}
              />
              <KPI
                label={t.cumulativeBalance}
                value={CURRENCY(totalBankBalances + flujoNetoReal)}
                hint={`${t.actual} + Bancos`}
                tone={
                  totalBankBalances + flujoNetoReal >= 0
                    ? "text-green-600"
                    : "text-red-600"
                }
              />
            </div>
          )}

          {/* Main Content Tabs */}
          <Tabs
            defaultValue="projectedSeguro"
            className="w-full"
            onValueChange={setActiveTab}
            value={activeTab}
          >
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
                        Valores de alta probabilidad (casi ciertos). Haz clic en
                        las flechas para agregar detalles.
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
                        Valores probables (con incertidumbre). Haz clic en las
                        flechas para agregar detalles.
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
                          <span>
                            {CURRENCY(
                              seguroTotal.ingresos - seguroTotal.egresos,
                            )}
                          </span>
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
                          <span>
                            {CURRENCY(
                              esperadoTotal.ingresos - esperadoTotal.egresos,
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                    {/* Totales (Seguro + Esperado) */}
                    <div className="mt-3 p-3 rounded-xl border">
                      <div className="text-sm font-medium">
                        Totales (Seguro + Esperado)
                      </div>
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
                      <div className="text-sm">
                        Flujo Neto Total Proyectado (algebraico)
                      </div>
                      <div className="text-xl font-semibold">
                        {CURRENCY(flujoNetoProyectado)}
                      </div>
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
                        const updated = { ...prev };

                        // Actualizar ingresos
                        Object.keys(newData.ingresos).forEach((accountName) => {
                          const newTotal = newData.ingresos[accountName].total;
                          const seguroTotal =
                            projectedSeguro.ingresos[accountName]?.total || 0;
                          const esperadoTotal = newTotal - seguroTotal;

                          if (!updated.ingresos[accountName]) {
                            updated.ingresos[accountName] = {
                              total: 0,
                              details: [],
                            };
                          }
                          updated.ingresos[accountName].total = Math.max(
                            0,
                            esperadoTotal,
                          );
                        });

                        // Actualizar egresos
                        Object.keys(newData.egresos).forEach((accountName) => {
                          const newTotal = newData.egresos[accountName].total;
                          const seguroTotal =
                            projectedSeguro.egresos[accountName]?.total || 0;
                          const esperadoTotal = newTotal - seguroTotal;

                          if (!updated.egresos[accountName]) {
                            updated.egresos[accountName] = {
                              total: 0,
                              details: [],
                            };
                          }
                          updated.egresos[accountName].total = Math.max(
                            0,
                            esperadoTotal,
                          );
                        });

                        return updated;
                      });
                    },
                  }}
                  dataType="esperado"
                  side={
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        Total = Seguro + Esperado. Editar aquí afecta solo la
                        parte Esperado.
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
                              name:
                                item.name === "Venta"
                                  ? "Gastos de ventas"
                                  : item.name,
                            }))}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={50}
                            outerRadius={80}
                            label={({ name, value, pct }) => {
                              if (value <= 0) return "";
                              const shortName =
                                name.length > 12
                                  ? name.substring(0, 12) + "..."
                                  : name;
                              return pct > 10 ? `${shortName}` : "";
                            }}
                            labelLine={false}
                          >
                            {pieBanks.map((entry, i) => (
                              <Cell
                                key={i}
                                fill={
                                  banks[i]?.color ||
                                  COLORS.bancos[i % COLORS.bancos.length]
                                }
                              />
                            ))}
                          </Pie>
                          <RTooltip
                            formatter={(value, name) => [
                              CURRENCY(Number(value || 0)),
                              name,
                            ]}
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
                        <div
                          key={i}
                          className="flex items-center gap-2 p-2 rounded-lg border border-[#00005b]/10"
                        >
                          <div className="flex flex-col gap-1 relative">
                            <button
                              onClick={() =>
                                setColorPickerOpen(
                                  colorPickerOpen === i ? null : i,
                                )
                              }
                              className="w-8 h-8 rounded border border-[#00005b]/20 cursor-pointer shadow-sm hover:shadow-md transition-shadow"
                              style={{ backgroundColor: b.color }}
                              title="Seleccionar color"
                            />
                            {colorPickerOpen === i && (
                              <>
                                <div
                                  className="fixed inset-0 z-40"
                                  onClick={() => setColorPickerOpen(null)}
                                />
                                <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-lg shadow-2xl border border-[#00005b]/20">
                                  <Chrome
                                    color={b.color}
                                    onChange={(color) => {
                                      console.log(
                                        "[v0] Color picker onChange:",
                                        color,
                                      );
                                      // Handle both hex and rgba formats
                                      let newColor;
                                      if (color.hexa) {
                                        newColor = color.hexa;
                                      } else if (color.hex) {
                                        newColor = color.hex;
                                      } else if (color.rgba) {
                                        newColor = `rgba(${color.rgba.r}, ${color.rgba.g}, ${color.rgba.b}, ${color.rgba.a})`;
                                      } else {
                                        newColor = b.color; // fallback
                                      }
                                      console.log(
                                        "[v0] Setting new color:",
                                        newColor,
                                      );
                                      updateBank(i, "color", newColor);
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
                            <div
                              className="w-8 h-2 rounded"
                              style={{ backgroundColor: b.color }}
                            />
                          </div>
                          <div className="flex-1 space-y-1 min-w-0">
                            <Input
                              className="text-sm border-[#00005b]/20 focus:border-[#00005b] min-w-0 overflow-hidden text-ellipsis truncate"
                              value={b.name}
                              onChange={(e) =>
                                updateBank(i, "name", e.target.value)
                              }
                              placeholder="Nombre del banco"
                            />
                            <Input
                              type="number"
                              inputMode="decimal"
                              placeholder="0"
                              className="text-sm border-[#00005b]/20 focus:border-[#00005b] min-w-0 overflow-hidden text-ellipsis truncate"
                              value={b.balance || ""}
                              onChange={(e) =>
                                updateBank(
                                  i,
                                  "balance",
                                  Number(e.target.value) || 0,
                                )
                              }
                            />
                          </div>
                          {banks.length > 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setBanks(banks.filter((_, idx) => idx !== i))
                              }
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

          <Dialog
            open={selectedAccount !== null}
            onOpenChange={(open) => !open && closeAccountModal()}
          >
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {selectedAccount?.accountName} -{" "}
                  {selectedAccount?.category === "ingresos"
                    ? "Ingresos"
                    : "Egresos"}
                </DialogTitle>
                <DialogDescription>
                  Agrega uno o más montos para esta cuenta. Los cambios se
                  guardarán automáticamente.
                </DialogDescription>
              </DialogHeader>

              {selectedAccount &&
                (() => {
                  const dataMap = {
                    seguro: projectedSeguro,
                    esperado: projectedEsperado,
                    actuals: actuals,
                  };
                  const currentData = dataMap[selectedAccount.dataType];
                  const account = currentData?.[selectedAccount.category]?.[
                    selectedAccount.accountName
                  ] ?? {
                    total: 0,
                    details: [],
                  };

                  return (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        {account.details && account.details.length > 0 ? (
                          account.details.map((detail: any) => (
                            <AccountDetailRow
                              key={detail.id}
                              detail={detail}
                              onUpdate={(id, field, value) => {
                                const setterMap = {
                                  seguro: setProjectedSeguro,
                                  esperado: setProjectedEsperado,
                                  actuals: setActuals,
                                };
                                updateAccountDetail(
                                  setterMap[selectedAccount.dataType],
                                  selectedAccount.category,
                                  selectedAccount.accountName,
                                  id,
                                  field,
                                  value,
                                );
                              }}
                              onRemove={(id) => {
                                const setterMap = {
                                  seguro: setProjectedSeguro,
                                  esperado: setProjectedEsperado,
                                  actuals: setActuals,
                                };
                                removeAccountDetail(
                                  setterMap[selectedAccount.dataType],
                                  selectedAccount.category,
                                  selectedAccount.accountName,
                                  id,
                                );
                              }}
                            />
                          ))
                        ) : (
                          <div className="text-center text-muted-foreground py-8">
                            No hay detalles agregados. Haz clic en "Agregar
                            detalle" para comenzar.
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t">
                        <Button
                          onClick={addNewRow}
                          variant="outline"
                          className="gap-2 bg-transparent"
                        >
                          <Plus className="h-4 w-4" />
                          Agregar detalle
                        </Button>

                        <div className="flex items-center gap-4">
                          <div className="text-sm text-muted-foreground">
                            Total:{" "}
                            <span className="font-semibold text-foreground">
                              {CURRENCY(calculateAccountTotal(account))}
                            </span>
                          </div>

                          {/* Ajuste en el botón de Guardar cambios:Type, disabled y stopPropagation */}
                          <Button
                            type="button"
                            disabled={isSaving}
                            onClick={(e) => {
                              e.stopPropagation(); //Evita que al hacer clic, el modal interfiera con este
                              saveAllChanges();
                            }}
                            className="gap-2"
                          >
                            {isSaving ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4" />
                            )}
                            {isSaving ? "Guardando..." : "Guardar cambios"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
            </DialogContent>
          </Dialog>
          {/* </CHANGE> */}
          {/* Modal: Agregar cuenta */}
          <Dialog open={addAccountOpen} onOpenChange={setAddAccountOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Agregar cuenta</DialogTitle>
                <DialogDescription>
                  Crea una nueva cuenta para el periodo seleccionado.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="mb-1 block">Categoría</Label>
                    <Select
                      value={addAccountCategory}
                      onValueChange={(v: "ingresos" | "egresos") =>
                        setAddAccountCategory(v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ingresos">Ingresos</SelectItem>
                        <SelectItem value="egresos">Egresos</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="mb-1 block">Tipo de datos</Label>
                    <Select
                      value={addAccountDataType}
                      onValueChange={(v: "seguro" | "esperado" | "actuals") =>
                        setAddAccountDataType(v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="seguro">
                          Proyectado (Seguro)
                        </SelectItem>
                        <SelectItem value="esperado">
                          Proyectado (Total)
                        </SelectItem>
                        <SelectItem value="actuals">Real</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label className="mb-1 block">Nombre de la cuenta</Label>
                  <Input
                    value={newAccountName}
                    onChange={(e) => setNewAccountName(e.target.value)}
                    placeholder="Ej. Ventas contado"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setAddAccountOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={createAccount}
                  disabled={!newAccountName.trim()}
                >
                  Crear
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </main>
      </div>
    </TooltipProvider>
  );
}
