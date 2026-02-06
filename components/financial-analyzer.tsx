// @ts-nocheck

"use client";

// =============================================================================
// FINANCIAL ANALYZER COMPONENT V2
// =============================================================================
// Componente principal para análisis financiero completo con:
// - Estados de Resultados y Balance General
// - Cálculo automático de ratios financieros
// - Análisis DuPont de 3 pasos
// - Exportación a PDF y Excel
// - Soporte multiidioma (ES/EN)
// =============================================================================

import type React from "react";

import { activityService } from "@/components/activityService";


import { useMemo, useRef, useState, useEffect } from "react"; // Import useEffect
import { motion } from "framer-motion";

// Iconos de Lucide React
import {
  Download,
  FileSpreadsheet,
  BarChart2,
  Plus,
  Calculator,
  TrendingUp,
  Trash2,
  Upload,
  BarChart3,
  Save,
  Loader2,
  Calendar,
} from "lucide-react";

// Componentes de gráficos Recharts
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

// Componentes UI de shadcn/ui
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Librerías externas
// @ts-ignore
import * as XLSX from "xlsx";

// Utilidades internas
import { createPrintHandler } from "../utils/pdf-export"; // Fixed import path to use pdf-export instead of pdf-template
import type { TemplateData } from "../utils/pdf-template"; // Corrected import path

// Supabase client
import { createClient } from "../lib/supabase";
//import {saveIncomeStatement, saveBalanceSheet } from "../lib/database-functions"
import { saveCashFlowReal } from "../lib/database-functions";

// Auth context
import { useAuth } from "../context/AuthContext";

// =============================================================================
// TIPOS DE DATOS
// =============================================================================

/**
 * Estructura del Estado de Resultados
 * Incluye todos los campos necesarios para análisis financiero completo
 */
type IncomeStatement = {
  // Ingresos
  revenue: number; // Ventas/Ingresos brutos
  returnsAllowances: number; // Devoluciones y descuentos
  otherIncome: number; // Otros ingresos

  // Costos y gastos operativos
  cogs: number; // Costo de Ventas
  sellingExpenses: number; // Gastos de venta
  adminGeneralExpenses: number; // Gastos generales y administrativos
  rAndD: number; // Investigación y desarrollo
  depreciationAmortization: number; // Depreciación y amortización
  otherOperatingExpenses: number; // Otros gastos operativos

  // Gastos no operativos
  interestExpense: number; // Gastos por intereses
  otherNonOperating: number; // Otros ingresos/gastos no operativos (neto)
  taxes: number; // Impuestos sobre la renta

  // Campos calculados automáticamente
  operatingIncome: number; // Utilidad operativa
  ebt: number; // Utilidad antes de impuestos
  netIncome: number; // Utilidad neta

  // Campos adicionales para análisis
  capex: number; // Gastos de capital (no P&L) - para indicadores

  // Líneas personalizadas
  customLines: { name: string; value: number; affect: "income" | "expense" }[];
};

/**
 * Estructura del Balance General
 * Organizado por activos, pasivos y patrimonio
 */
type BalanceSheet = {
  // Activos corrientes
  cash: number; // Efectivo y equivalentes
  accountsReceivable: number; // Cuentas por cobrar
  inventory: number; // Inventario
  otherCurrentAssets: number; // Otros activos corrientes
  totalCurrentAssets: number; // Total activos corrientes (calculado)

  // Activos no corrientes
  ppeNet: number; // Propiedad, planta y equipo (neto)
  intangibleAssets: number; // Activos intangibles
  otherNonCurrentAssets: number; // Otros activos no corrientes
  totalAssets: number; // Total activos (calculado)

  // Pasivos corrientes
  accountsPayable: number; // Cuentas por pagar
  shortTermDebt: number; // Deuda de corto plazo
  otherCurrentLiabilities: number; // Otros pasivos corrientes
  totalCurrentLiabilities: number; // Total pasivos corrientes (calculado)

  // Pasivos no corrientes
  longTermDebt: number; // Deuda de largo plazo
  otherNonCurrentLiabilities: number; // Otros pasivos no corrientes
  totalLiabilities: number; // Total pasivos (calculado)

  // Patrimonio
  commonEquity: number; // Patrimonio común
  retainedEarnings: number; // Utilidades retenidas
  otherEquity: number; // Otros componentes de patrimonio
  totalEquity: number; // Total patrimonio (calculado)

  // Elementos personalizados
  customAssets: { name: string; value: number }[];
  customLiabilities: { name: string; value: number }[];
  customEquity: { name: string; value: number }[];
};

// =============================================================================
// FUNCIONES UTILITARIAS
// =============================================================================

/**
 * Formatea números como moneda USD
 */
const currency = (n: number) =>
  isFinite(n)
    ? n.toLocaleString(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      })
    : "-";

/**
 * Formatea números como porcentaje
 */
const pct = (n: number) => (isFinite(n) ? (n * 100).toFixed(1) + "%" : "-");

/**
 * Convierte NaN o Infinity a 0 para cálculos seguros
 */
const safe = (n: number) => (isFinite(n) ? n : 0);

// =============================================================================
// FUNCIONES DE CÁLCULO FINANCIERO
// =============================================================================

/**
 * Calcula campos derivados del Estado de Resultados
 * @param is_ - Estado de resultados base
 * @returns Estado de resultados con campos calculados
 */
function computeIncomeDerived(is_: IncomeStatement): IncomeStatement {
  const grossProfit = safe(
    is_.revenue - is_.returnsAllowances + is_.otherIncome - is_.cogs,
  );
  const operatingExpenses = safe(
    is_.sellingExpenses +
      is_.adminGeneralExpenses +
      is_.rAndD +
      is_.depreciationAmortization +
      is_.otherOperatingExpenses,
  );

  const customNet = is_.customLines.reduce(
    (acc, l) => acc + (l.affect === "income" ? l.value : -l.value),
    0,
  );

  const operatingIncome = safe(grossProfit - operatingExpenses);
  const ebt = safe(
    operatingIncome - is_.interestExpense + is_.otherNonOperating,
  );
  const netIncome = safe(ebt - is_.taxes + customNet);

  return { ...is_, operatingIncome, ebt, netIncome };
}

/**
 * Calcula campos derivados del Balance General
 * @param bs - Balance general base
 * @returns Balance general con totales calculados
 */
function computeBalanceDerived(bs: BalanceSheet): BalanceSheet {
  const totalCurrentAssets = safe(
    bs.cash +
      bs.accountsReceivable +
      bs.inventory +
      bs.otherCurrentAssets +
      bs.customAssets.reduce((a, c) => a + c.value, 0),
  );
  const totalNonCurrentAssets = safe(
    bs.ppeNet + bs.intangibleAssets + bs.otherNonCurrentAssets,
  );
  const totalAssets = safe(totalCurrentAssets + totalNonCurrentAssets);

  const totalCurrentLiabilities = safe(
    bs.accountsPayable +
      bs.shortTermDebt +
      bs.otherCurrentLiabilities +
      bs.customLiabilities.reduce((a, c) => a + c.value, 0),
  );
  const totalNonCurrentLiabilities = safe(
    bs.longTermDebt + bs.otherNonCurrentLiabilities,
  );
  const totalLiabilities = safe(
    totalCurrentLiabilities + totalNonCurrentLiabilities,
  );

  const totalEquity = safe(
    bs.commonEquity +
      bs.retainedEarnings +
      bs.otherEquity +
      bs.customEquity.reduce((a, c) => a + c.value, 0),
  );

  return {
    ...bs,
    totalCurrentAssets,
    totalAssets,
    totalCurrentLiabilities,
    totalLiabilities,
    totalEquity,
  };
}

/**
 * Calcula todos los ratios financieros incluyendo análisis DuPont
 * @param is_ - Estado de resultados procesado
 * @param bs - Balance general procesado
 * @returns Objeto con todos los ratios calculados
 */
function computeRatios(is_: IncomeStatement, bs: BalanceSheet) {
  const assets = safe(bs.totalAssets);
  const equity = safe(bs.totalEquity);
  const liabilities = safe(bs.totalLiabilities);
  const currentAssets = safe(bs.totalCurrentAssets);
  const currentLiabilities = safe(bs.totalCurrentLiabilities);
  const inventory = safe(bs.inventory);
  const cashEquivalents = safe(bs.cash);
  const accountsReceivable = safe(bs.accountsReceivable);

  const netSales = safe(is_.revenue - is_.returnsAllowances + is_.otherIncome);
  const cogs = safe(is_.cogs);
  const grossProfit = safe(netSales - cogs);
  const operatingIncome = safe(is_.operatingIncome);
  const ebt = safe(is_.ebt);
  const netIncome = safe(is_.netIncome);

  const opex = safe(
    is_.sellingExpenses +
      is_.adminGeneralExpenses +
      is_.rAndD +
      is_.otherOperatingExpenses,
  );
  const capex = safe(is_.capex);

  const currentRatio =
    currentLiabilities !== 0 ? currentAssets / currentLiabilities : Number.NaN;
  const quickRatio =
    currentLiabilities !== 0
      ? (currentAssets - inventory) / currentLiabilities
      : Number.NaN;
  const cashRatio =
    currentLiabilities !== 0
      ? cashEquivalents / currentLiabilities
      : Number.NaN;

  const debtRatio = assets !== 0 ? liabilities / assets : Number.NaN;
  const debtToEquity = equity !== 0 ? liabilities / equity : Number.NaN;
  const equityMultiplier = equity !== 0 ? assets / equity : Number.NaN;

  const grossMargin = netSales !== 0 ? grossProfit / netSales : Number.NaN;
  const operatingMargin =
    netSales !== 0 ? operatingIncome / netSales : Number.NaN;
  const netMargin = netSales !== 0 ? netIncome / netSales : Number.NaN;
  const roa = assets !== 0 ? netIncome / assets : Number.NaN;
  const roe = equity !== 0 ? netIncome / equity : Number.NaN;

  const assetTurnover = assets !== 0 ? netSales / assets : Number.NaN;
  const dupontROE =
    safe(netMargin) * safe(assetTurnover) * safe(equityMultiplier);

  const depreciationOverGrossProfit =
    grossProfit !== 0 ? is_.depreciationAmortization / grossProfit : Number.NaN;
  const interestOverOperatingIncome =
    operatingIncome !== 0 ? is_.interestExpense / operatingIncome : Number.NaN;
  const netIncomeOverRevenue =
    netSales !== 0 ? netIncome / netSales : Number.NaN;
  const debtOverEquity = equity !== 0 ? liabilities / equity : Number.NaN;
  const capexOverNetIncome = netIncome !== 0 ? capex / netIncome : Number.NaN;

  const capexOverRevenue = netSales !== 0 ? capex / netSales : Number.NaN;
  const opexOverRevenue = netSales !== 0 ? opex / netSales : Number.NaN;

  const interestCoverage =
    is_.interestExpense !== 0
      ? operatingIncome / is_.interestExpense
      : Number.NaN;

  return {
    currentRatio,
    quickRatio,
    cashRatio,

    debtRatio,
    debtToEquity,
    equityMultiplier,

    grossMargin,
    operatingMargin,
    netMargin,
    roa,
    roe,
    assetTurnover,
    dupontROE,

    // Indicadores adicionales
    gaOverGrossProfit:
      grossProfit !== 0 ? is_.adminGeneralExpenses / grossProfit : Number.NaN,
    interestCoverage,
    parts: { netMargin, assetTurnover, equityMultiplier },
    depreciationOverGrossProfit,
    interestOverOperatingIncome,
    netIncomeOverRevenue,
    debtOverEquity,
    capexOverNetIncome,

    // CapEx/OpEx
    capexAmount: capex,
    opexAmount: opex,
    capexOverRevenue,
    opexOverRevenue,
  };
}

// =============================================================================
// CONFIGURACIÓN Y CONSTANTES
// =============================================================================

/**
 * Paleta de colores base para gráficos
 * Basada en el color principal #00005b de la aplicación
 */
const DEFAULT_COLORS = [
  "#00005b",
  "#1e1b4b",
  "#312e81",
  "#3730a3",
  "#4338ca",
  "#4f46e5",
  "#6366f1",
  "#8b5cf6",
];

/**
 * Objeto de traducciones completo para soporte multiidioma
 * Incluye todos los términos financieros y elementos de UI
 */
const translations = {
  es: {
    // Navegación y UI
    clearAllData: "Limpiar Todos los Datos",
    confirmClear: "¿Estás seguro de que quieres limpiar todos los datos?",
    loadData: "Cargar Datos",
    dashboard: "Dashboard",
    charts: "Gráficos",
    export: "Exportar",

    // Términos financieros básicos
    incomeStatement: "Estado de Resultados",
    balanceSheet: "Balance General",
    revenue: "Ingresos",
    expenses: "Gastos",
    netIncome: "Utilidad Neta",
    assets: "Activos",
    liabilities: "Pasivos",
    equity: "Patrimonio",

    // Ratios and analysis
    financialRatios: "Ratios Financieros",
    liquidityRatios: "Ratios de Liquidez",
    profitabilityRatios: "Ratios de Rentabilidad",
    leverageRatios: "Ratios de Endeudamiento",
    dupontAnalysis: "Análisis DuPont",

    // Actions
    addCustomLine: "Agregar Línea Personalizada",
    exportPDF: "Exportar PDF",
    exportExcel: "Exportar Excel",

    // Messages
    exportError: "Error al exportar",
    exportSuccess: "Exportado exitosamente",
    noContent: "No hay contenido para exportar",
    generating: "Generando...",

    // Income Statement fields
    grossRevenue: "Ingresos Brutos",
    returnsAllowances: "Devoluciones y Descuentos",
    netRevenue: "Ingresos Netos",
    cogs: "Costo de Ventas (COGS)",
    grossProfit: "Utilidad Bruta",
    sellingExpenses: "Gastos de Venta",
    adminGeneralExpenses: "Gastos G&A",
    rAndD: "I+D",
    depreciationAmortization: "Depreciación y Amortización",
    otherOperatingExpenses: "Otros Gastos Operativos",
    operatingIncome: "Utilidad Operativa",
    interestExpense: "Gastos por Intereses",
    otherIncomeExpense: "Otros Ingresos/Gastos",
    pretaxIncome: "Utilidad antes de Impuestos",
    incomeTaxExpense: "Gastos por Impuestos",
    capex: "CapEx",

    // Balance Sheet fields
    cashEquivalents: "Efectivo y Equivalentes",
    accountsReceivable: "Cuentas por Cobrar",
    inventory: "Inventario",
    otherCurrentAssets: "Otros Activos Corrientes",
    ppeNet: "Propiedad, Planta y Equipo (neto)",
    intangibleAssets: "Activos Intangibles",
    otherNonCurrentAssets: "Otros Activos No Corrientes",
    accountsPayable: "Cuentas por Pagar",
    shortTermDebt: "Deuda de Corto Plazo",
    otherCurrentLiabilities: "Otros Pasivos Corrientes",
    longTermDebt: "Deuda de Largo Plazo",
    otherNonCurrentLiabilities: "Otros Pasivos No Corrientes",
    commonEquity: "Patrimonio Común",
    retainedEarnings: "Utilidades Retenidas",
    otherEquity: "Otros Componentes de Patrimonio",

    // Custom items
    customAssets: "Activos personalizados",
    customLiabilities: "Pasivos personalizados",
    customEquity: "Patrimonio personalizado",
    customLines: "Partidas Personalizadas",
    addItem: "Agregar partida",
    newItem: "Nueva partida",
    customAsset: "Activo personalizado",
    customLiability: "Pasivo personalizado",
    customEquityItem: "Patrimonio personalizado",

    // KPIs and ratios
    currentRatio: "Razón Corriente",
    quickRatio: "Prueba Ácida",
    cashRatio: "Razón de Efectivo",
    debtRatio: "Endeudamiento (Pasivo/Activo)",
    debtToEquity: "Deuda/Patrimonio",
    equityMultiplier: "Multiplicador Patrimonial",
    grossMargin: "Margen Bruto",
    operatingMargin: "Margen Operativo",
    netMargin: "Margen Neto",
    roa: "ROA",
    roe: "ROE",
    assetTurnover: "Rotación de Activos",
    dupontROE: "DuPont ROE",

    // DuPont Model
    dupontModel: "Modelo DuPont (3 pasos)",
    dupontDescription:
      "Margen Neto × Rotación de Activos × Multiplicador Patrimonial.",

    // Export section
    exportToPDF: "Exportar a PDF",
    exportToExcel: "Exportar a Excel",
    pdfDescription: "Resumen ejecutivo con dashboard (incluye CapEx & OpEx).",
    excelDescription:
      "Estado de Resultados, Balance y hoja de ratios (con CapEx/OpEx).",
    downloadPDF: "Descargar PDF",
    downloadExcel: "Descargar Excel",
  },
  en: {
    // Navigation and UI
    clearAllData: "Clear All Data",
    confirmClear: "Are you sure you want to clear all data?",
    testData: "Default values are for testing only",
    loadData: "Load Data",
    dashboard: "Dashboard",
    charts: "Charts",
    export: "Export",

    // Financial terms
    incomeStatement: "Income Statement",
    balanceSheet: "Balance Sheet",
    revenue: "Revenue",
    expenses: "Expenses",
    netIncome: "Net Income",
    assets: "Assets",
    liabilities: "Liabilities",
    equity: "Equity",

    // Ratios and analysis
    financialRatios: "Financial Ratios",
    liquidityRatios: "Liquidity Ratios",
    profitabilityRatios: "Profitability Ratios",
    leverageRatios: "Leverage Ratios",
    dupontAnalysis: "DuPont Analysis",

    // Actions
    addCustomLine: "Add Custom Line",
    exportPDF: "Export PDF",
    exportExcel: "Export Excel",

    // Messages
    exportError: "Export error",
    exportSuccess: "Exported successfully",
    noContent: "No content to export",
    generating: "Generating...",

    // Income Statement fields
    grossRevenue: "Gross Revenue",
    returnsAllowances: "Returns & Allowances",
    netRevenue: "Net Revenue",
    cogs: "Cost of Goods Sold (COGS)",
    grossProfit: "Gross Profit",
    sellingExpenses: "Selling Expenses",
    adminGeneralExpenses: "General & Administrative",
    rAndD: "R&D",
    depreciationAmortization: "Depreciation & Amortization",
    otherOperatingExpenses: "Other Operating Expenses",
    operatingIncome: "Operating Income",
    interestExpense: "Interest Expense",
    otherIncomeExpense: "Other Income/Expense",
    pretaxIncome: "Pre-tax Income",
    incomeTaxExpense: "Income Tax Expense",
    capex: "CapEx",

    // Balance Sheet fields
    cashEquivalents: "Cash & Equivalents",
    accountsReceivable: "Accounts Receivable",
    inventory: "Inventory",
    otherCurrentAssets: "Other Current Assets",
    ppeNet: "Property, Plant & Equipment (net)",
    intangibleAssets: "Intangible Assets",
    otherNonCurrentAssets: "Other Non-Current Assets",
    accountsPayable: "Accounts Payable",
    shortTermDebt: "Short-term Debt",
    otherCurrentLiabilities: "Other Current Liabilities",
    longTermDebt: "Long-term Debt",
    otherNonCurrentLiabilities: "Other Non-Current Liabilities",
    commonEquity: "Common Equity",
    retainedEarnings: "Retained Earnings",
    otherEquity: "Other Equity Components",

    // Custom items
    customAssets: "Custom assets",
    customLiabilities: "Custom liabilities",
    customEquity: "Custom equity",
    customLines: "Custom Lines",
    addItem: "Add item",
    newItem: "New item",
    customAsset: "Custom asset",
    customLiability: "Custom liability",
    customEquityItem: "Custom equity",

    // KPIs and ratios
    currentRatio: "Current Ratio",
    quickRatio: "Quick Ratio",
    cashRatio: "Cash Ratio",
    debtRatio: "Debt Ratio (Liability/Asset)",
    debtToEquity: "Debt/Equity",
    equityMultiplier: "Equity Multiplier",
    grossMargin: "Gross Margin",
    operatingMargin: "Operating Margin",
    netMargin: "Net Margin",
    roa: "ROA",
    roe: "ROE",
    assetTurnover: "Asset Turnover",
    dupontROE: "DuPont ROE",

    // DuPont Model
    dupontModel: "DuPont Model (3-step)",
    dupontDescription: "Net Margin × Asset Turnover × Equity Multiplier.",

    // Export section
    exportToPDF: "Export to PDF",
    exportToExcel: "Export to Excel",
    pdfDescription: "Executive summary with dashboard (includes CapEx & OpEx).",
    excelDescription:
      "Income Statement, Balance Sheet and ratios sheet (with CapEx/OpEx).",
    downloadPDF: "Download PDF",
    downloadExcel: "Download Excel",
  },
};

// =============================================================================
// COMPONENTE PRINCIPAL
// =============================================================================

/**
 * Componente principal del analizador financiero
 * @param locale - Idioma de la interfaz ("es" | "en")
 */
export default function FinancialAnalyzerAppV2({
  locale = "es",
}: {
  locale?: "es" | "en";
}) {
  const [colorfulCharts, setColorfulCharts] = useState(false); // Changed default to false for better accessibility

  const [period, setPeriod] = useState({
    m: new Date().getMonth() + 1,
    y: new Date().getFullYear(),
  });

  const [isData, setIsData] = useState<IncomeStatement>({
    // ! Se cambiaron valores a 0 para eliminar datos "quemados" del código heredado.
    // * Esto garantiza que la interfaz inicie limpia y provenga solo de Supabase.
    // ? Justificación: Evita confusión al usuario y permite validar la persistencia real tras F5.

    revenue: 0,
    returnsAllowances: 0,
    otherIncome: 0,
    cogs: 0,
    sellingExpenses: 0,
    adminGeneralExpenses: 0,
    rAndD: 0,
    depreciationAmortization: 0,
    otherOperatingExpenses: 0,
    capex: 0,
    operatingIncome: 0, // Calculado automáticamente
    interestExpense: 0,
    otherNonOperating: 0,
    ebt: 0, // Calculado automáticamente
    taxes: 0,
    netIncome: 0, // Calculado automáticamente
    customLines: [],
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false); // Added loading state for data loading
  const [organizationId, setOrganizationId] = useState<string | null>(null);

  const [bsData, setBsData] = useState<BalanceSheet>({
    // ! Aquí también cambiaron valores a 0 para eliminar datos "quemados" del código heredado.
    // * Esto garantiza que la interfaz inicie limpia y provenga solo de Supabase.
    // ? Justificación: Evita confusión al usuario y permite validar la persistencia real tras F5.

    cash: 0,
    accountsReceivable: 0,
    inventory: 0,
    otherCurrentAssets: 0,
    totalCurrentAssets: 0, // Calculado automáticamente
    ppeNet: 0,
    intangibleAssets: 0,
    otherNonCurrentAssets: 0,
    totalAssets: 0, // Calculado automáticamente

    accountsPayable: 0,
    shortTermDebt: 0,
    otherCurrentLiabilities: 0,
    totalCurrentLiabilities: 0, // Calculado automáticamente
    longTermDebt: 0,
    otherNonCurrentLiabilities: 0,
    totalLiabilities: 0, // Calculado automáticamente

    commonEquity: 0,
    retainedEarnings: 0,
    otherEquity: 0,
    totalEquity: 0, // Calculado automáticamente

    customAssets: [],
    customLiabilities: [],
    customEquity: [],
  });

  // ==========================================
  // ESTADO DE FLUJO DE CAJA (REAL)
  // ==========================================
  const [cashFlowData, setCashFlowData] = useState({
    ingresos: [
      { name: "Ventas contado", monto: 0 },
      { name: "Cobros a crédito", monto: 0 },
      { name: "Servicios técnicos", monto: 0 },
      { name: "Contratos postventa", monto: 0 },
      { name: "Devoluciones proveedores", monto: 0 },
      { name: "Ingresos financieros (intereses)", monto: 0 },
      { name: "Otros ingresos", monto: 0 },
    ],
    egresos: [
      { name: "Compras de inventario", monto: 0 },
      { name: "Nómina y beneficios", monto: 0 },
      { name: "Comisiones de venta", monto: 0 },
      { name: "Alquileres y mantenimiento", monto: 0 },
      { name: "Servicios básicos (agua, luz, internet)", monto: 0 },
      { name: "Logística (fletes, aduana)", monto: 0 },
      { name: "Marketing y publicidad", monto: 0 },
      { name: "Impuestos y tasas", monto: 0 },
      { name: "Seguros", monto: 0 },
      { name: "Honorarios profesionales", monto: 0 },
      { name: "Intereses y comisiones bancarias", monto: 0 },
      { name: "Capex", monto: 0 },
      { name: "Otros egresos", monto: 0 },
    ],
  });

  const dashboardRef = useRef<HTMLDivElement>(null);
  const chartsRef = useRef<HTMLDivElement>(null);

  const isDerived = useMemo(() => computeIncomeDerived(isData), [isData]);
  const bsDerived = useMemo(() => computeBalanceDerived(bsData), [bsData]);
  const ratios = useMemo(
    () => computeRatios(isDerived, bsDerived),
    [isDerived, bsDerived],
  ); // Corrected dependency

  const netSales = useMemo(
    () =>
      safe(
        isDerived.revenue - isDerived.returnsAllowances + isDerived.otherIncome,
      ),
    [isDerived],
  );
  const grossProfit = useMemo(
    () => safe(netSales - isDerived.cogs),
    [netSales, isDerived],
  );

  const t = translations[locale];

  const barData = [
    { name: t.roe, value: ratios.roe },
    { name: t.roa, value: ratios.roa },
    { name: t.grossMargin, value: ratios.grossMargin },
    { name: t.operatingMargin, value: ratios.operatingMargin },
    { name: t.netMargin, value: ratios.netMargin },
  ];

  const pieExpenses = [
    { name: "COGS", value: isDerived.cogs },
    {
      name: locale === "es" ? "Gastos de venta" : "Selling",
      value: isDerived.sellingExpenses,
    },
    { name: "G&A", value: isDerived.adminGeneralExpenses },
    { name: locale === "es" ? "I+D" : "R&D", value: isDerived.rAndD },
    {
      name: locale === "es" ? "DA" : "D&A",
      value: isDerived.depreciationAmortization,
    },
    {
      name: locale === "es" ? "Otros Op." : "Other Op.",
      value: isDerived.otherOperatingExpenses,
    },
    { name: "CapEx", value: isDerived.capex },
  ];

  const pieAssets = [
    { name: locale === "es" ? "Efectivo" : "Cash", value: bsDerived.cash },
    {
      name: locale === "es" ? "CxC" : "A/R",
      value: bsDerived.accountsReceivable,
    },
    {
      name: locale === "es" ? "Inventario" : "Inventory",
      value: bsDerived.inventory,
    },
    {
      name: locale === "es" ? "Act. Corr. Otros" : "Other Current",
      value: bsDerived.otherCurrentAssets,
    },
    { name: "PPE", value: bsDerived.ppeNet },
    {
      name: locale === "es" ? "Intangibles" : "Intangibles",
      value: bsDerived.intangibleAssets,
    },
    {
      name: locale === "es" ? "Act. No Corr. Otros" : "Other Non-Current",
      value: bsDerived.otherNonCurrentAssets,
    },
  ];

  function addCustomIS() {
    setIsData((prev) => ({
      ...prev,
      customLines: [
        ...prev.customLines,
        { name: t.newItem, value: 0, affect: "expense" },
      ],
    }));
  }

  function addCustomAsset() {
    setBsData((prev) => ({
      ...prev,
      customAssets: [...prev.customAssets, { name: t.customAsset, value: 0 }],
    }));
  }
  function addCustomLiability() {
    setBsData((prev) => ({
      ...prev,
      customLiabilities: [
        ...prev.customLiabilities,
        { name: t.customLiability, value: 0 },
      ],
    }));
  }
  function addCustomEquity() {
    setBsData((prev) => ({
      ...prev,
      customEquity: [
        ...prev.customEquity,
        { name: t.customEquityItem, value: 0 },
      ],
    }));
  }

  const getMonthName = (month: number) => {
    const months =
      locale === "es"
        ? [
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
        : [
            "January",
            "February",
            "March",
            "April",
            "May",
            "June",
            "July",
            "August",
            "September",
            "October",
            "November",
            "December",
          ];
    return months[month - 1];
  };

  const loadFinancialData = async (month: number, year: number) => {
    const effectiveOrgId = organizationId || userProfile?.organization_id;
    if (!effectiveOrgId) return;

    setIsLoading(true);
    try {
      const supabase = createClient();

      // 1. Estado de Resultados
      const { data: income } = await supabase
        .from("financial_statements")
        .select("id, income_statements(*)")
        .eq("organization_id", effectiveOrgId)
        .eq("period_month", month)
        .eq("period_year", year)
        .eq("statement_type", "income_statement")
        .maybeSingle();

      if (income?.income_statements) {
        const d = income.income_statements as any;
        setIsData({
          revenue: d.revenue || 0,
          returnsAllowances: d.returns_allowances || 0, // Traducido de snake_case
          otherIncome: d.other_income || 0,
          cogs: d.cogs || 0,
          sellingExpenses: d.selling_expenses || 0,
          adminGeneralExpenses: d.admin_general_expenses || 0,
          rAndD: d.r_and_d || 0,
          depreciationAmortization: d.depreciation_amortization || 0,
          otherOperatingExpenses: d.other_operating_expenses || 0,
          interestExpense: d.interest_expense || 0,
          otherNonOperating: d.other_non_operating || 0,
          taxes: d.taxes || 0,
          capex: d.capex || 0,
          operatingIncome: d.operating_income || 0,
          ebt: d.ebt || 0,
          netIncome: d.net_income || 0,
          customLines: d.custom_lines || [],
        });
      }

      // 2. Balance General
      const { data: balance } = await supabase
        .from("financial_statements")
        .select("id, balance_sheets(*)")
        .eq("organization_id", effectiveOrgId)
        .eq("period_month", month)
        .eq("period_year", year)
        .eq("statement_type", "balance_sheet")
        .maybeSingle();

      if (balance?.balance_sheets) {
        const d = balance.balance_sheets as any;
        setBsData({
          cash: d.cash || 0,
          accountsReceivable: d.accounts_receivable || 0,
          inventory: d.inventory || 0,
          otherCurrentAssets: d.other_current_assets || 0,
          totalCurrentAssets: d.total_current_assets || 0,
          ppeNet: d.ppe_net || 0,
          intangibleAssets: d.intangible_assets || 0,
          otherNonCurrentAssets: d.other_non_current_assets || 0,
          totalAssets: d.total_assets || 0,
          accountsPayable: d.accounts_payable || 0,
          shortTermDebt: d.short_term_debt || 0,
          otherCurrentLiabilities: d.other_current_liabilities || 0,
          totalCurrentLiabilities: d.total_current_liabilities || 0,
          longTermDebt: d.long_term_debt || 0,
          otherNonCurrentLiabilities: d.other_non_current_liabilities || 0,
          totalLiabilities: d.total_liabilities || 0,
          commonEquity: d.common_equity || 0,
          retainedEarnings: d.retained_earnings || 0,
          otherEquity: d.other_equity || 0,
          totalEquity: d.total_equity || 0,
          customAssets: d.custom_assets || [],
          customLiabilities: d.custom_liabilities || [],
          customEquity: d.custom_equity || [],
        });
      }
    } catch (error) {
      console.error("Error cargando datos:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const resetToZeros = () => {
    setIsData({
      revenue: 0,
      returnsAllowances: 0,
      otherIncome: 0,
      cogs: 0,
      sellingExpenses: 0,
      adminGeneralExpenses: 0,
      rAndD: 0,
      depreciationAmortization: 0,
      otherOperatingExpenses: 0,
      interestExpense: 0,
      otherNonOperating: 0,
      taxes: 0,
      capex: 0,
      operatingIncome: 0,
      ebt: 0,
      netIncome: 0,
      customLines: [],
    });

    setBsData({
      cash: 0,
      accountsReceivable: 0,
      inventory: 0,
      otherCurrentAssets: 0,
      totalCurrentAssets: 0,
      ppeNet: 0,
      intangibleAssets: 0,
      otherNonCurrentAssets: 0,
      totalAssets: 0,
      accountsPayable: 0,
      shortTermDebt: 0,
      otherCurrentLiabilities: 0,
      totalCurrentLiabilities: 0,
      longTermDebt: 0,
      otherNonCurrentLiabilities: 0,
      totalLiabilities: 0,
      commonEquity: 0,
      retainedEarnings: 0,
      otherEquity: 0,
      totalEquity: 0,
      customAssets: [],
      customLiabilities: [],
      customEquity: [],
    });
  };

  const supabase = createClient();

  // Removed direct usage of supabase.auth.getUser()
  const { userProfile } = useAuth(); // Use auth context instead of calling supabase.auth.getUser() directly

  // Removed the old fetchUser useEffect that was causing "Auth session missing!" error
  // The user data is now available from the auth context
  // ==========================================
  // PERSISTENCIA LOCAL PROTEGIDA (V2)
  // ==========================================

  // --- AGREGAR ESTO AL INICIO DE TU COMPONENTE ---
  const isInitialMount = useRef(true);

  // ==========================================
  // PERSISTENCIA LOCAL BLINDADA
  // ==========================================

  // 1. RECUPERACIÓN (Al cambiar mes/año)
  useEffect(() => {
    const draftKey = `inducom_fs_draft_${period.y}_${period.m}`;
    const savedDraft = localStorage.getItem(draftKey);
    if (savedDraft) {
      const parsed = JSON.parse(savedDraft);
      if (parsed.isData) setIsData(parsed.isData);
      if (parsed.bsData) setBsData(parsed.bsData);
      console.log(`[Cache] Cargado borrador de ${period.m}/${period.y}`);
    } else {
      resetToZeros();
    }
  }, [period.y, period.m]);

  // 2. AUTO-GUARDADO (Con Escudo de Carga)
  useEffect(() => {
    // BLOQUEO CRÍTICO: No guardes nada si estamos en proceso de carga
    if (isLoading) return;

    // Solo guardamos si hay datos reales
    const hasData = isData.revenue > 0 || bsData.cash > 0 || isData.customLines.length > 0;
    
    if (hasData) {
      const draftKey = `inducom_fs_draft_${period.y}_${period.m}`;
      localStorage.setItem(draftKey, JSON.stringify({ isData, bsData }));
    }
  }, [isData, bsData, period.y, period.m, isLoading]); // <--- isLoading debe estar aquí
  // ==========================================
  // CARGAR EL ORGANIZATION_ID DEL USUARIO
  // ==========================================
  useEffect(() => {
    // CAMBIO 4: Sincronizar organizationId directamente desde el perfil del usuario autenticado
    if (userProfile?.organization_id) {
      setOrganizationId(userProfile.organization_id);
      console.log(
        "[v0] Organización sincronizada correctamente:",
        userProfile.organization_id,
      );
    }
  }, [userProfile]);

  useEffect(() => {
    loadFinancialData(period.m, period.y);
  }, [period.m, period.y, userProfile]); //[period.m, period.y, organizationId]); // Se añade organizationId como dependencia para cargar datos al iniciar sesión

  // Helper: busca o crea el registro en financial_statements y devuelve su id
  async function getOrCreateFinancialStatementId(
    supabase: any,
    params: {
      organizationId: string;
      userId: string;
      year: number;
      month: number;
      statementType: string;
    },
  ) {
    const { organizationId, userId, year, month, statementType } = params;
    //LOG AGREGADO:

    console.log(
      `[DB Debug] Buscando statement: ${statementType} para ${month}/${year}`,
    );

    // 1 Buscar si ya existe el registro
    const { data: existing, error: selectError } = await supabase
      .from("financial_statements")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("user_id", userId)
      .eq("period_year", year)
      .eq("period_month", month)
      .eq("statement_type", statementType)
      .maybeSingle();

    if (selectError) throw selectError;
    if (existing?.id) return existing.id;

    // 2 Si no existe, crear uno nuevo
    //LOG AGREGADO
    console.log("[DB Debug] No existe registro, creando uno nuevo...");

    const { data: inserted, error: insertError } = await supabase
      .from("financial_statements")
      .insert({
        organization_id: organizationId,
        user_id: userId, // ←  AQUI SE AGREGA EL user_id obligatorio
        period_year: year,
        period_month: month,
        statement_type: statementType,
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (insertError) throw insertError;
    return inserted.id;
  }

  const saveFinancialData = async () => {
    setIsSaving(true);
    setSaveStatus(null);

    console.log("[Save Debug] Iniciando sincronización paralela...");

    try {
      const supabase = createClient();
      const effectiveOrgId = organizationId || userProfile?.organization_id;
      const userId = userProfile?.id;

      if (!effectiveOrgId || !userId) {
        setSaveStatus("Error: Sesión o Empresa no detectada");
        setIsSaving(false);
        return;
      }

      // 1. OBTENER IDs EN PARALELO (Mucho más rápido)
      // En lugar de esperar uno por uno, pedimos ambos a la vez.
      const [incomeFSId, balanceFSId] = await Promise.all([
        getOrCreateFinancialStatementId(supabase, {
          organizationId: effectiveOrgId,
          userId,
          year: period.y,
          month: period.m,
          statementType: "income_statement",
        }),
        getOrCreateFinancialStatementId(supabase, {
          organizationId: effectiveOrgId,
          userId,
          year: period.y,
          month: period.m,
          statementType: "balance_sheet",
        }),
      ]);

      console.log("[Save Debug] IDs obtenidos, iniciando UPSERT masivo...");

      // 2. GUARDADO SIMULTÁNEO
      // Esto evita que si una tabla falla, la otra se quede esperando eternamente.
      await Promise.all([
        // --- Registro en income_statements ---
        supabase.from("income_statements").upsert(
          {
            financial_statement_id: incomeFSId,
            revenue: Number(isDerived.revenue) || 0,
            returns_allowances: Number(isDerived.returnsAllowances) || 0,
            other_income: Number(isDerived.otherIncome) || 0,
            cogs: Number(isDerived.cogs) || 0,
            admin_general_expenses: Number(isDerived.adminGeneralExpenses) || 0,
            selling_expenses: Number(isDerived.sellingExpenses) || 0,
            r_and_d: Number(isDerived.rAndD) || 0,
            depreciation_amortization:
              Number(isDerived.depreciationAmortization) || 0,
            other_operating_expenses:
              Number(isDerived.otherOperatingExpenses) || 0,
            interest_expense: Number(isDerived.interestExpense) || 0,
            other_non_operating: Number(isDerived.otherNonOperating) || 0,
            taxes: Number(isDerived.taxes) || 0,
            operating_income: Number(isDerived.operatingIncome) || 0,
            ebt: Number(isDerived.ebt) || 0,
            net_income: Number(isDerived.netIncome) || 0,
            capex: Number(isDerived.capex) || 0,
          },
          { onConflict: "financial_statement_id" },
        ),

        // --- Registro en balance_sheets ---
        supabase.from("balance_sheets").upsert(
          {
            financial_statement_id: balanceFSId,
            cash: Number(bsDerived.cash) || 0,
            accounts_receivable: Number(bsDerived.accountsReceivable) || 0,
            inventory: Number(bsDerived.inventory) || 0,
            other_current_assets: Number(bsDerived.otherCurrentAssets) || 0,
            total_current_assets: Number(bsDerived.totalCurrentAssets) || 0,
            ppe_net: Number(bsDerived.ppeNet) || 0,
            intangible_assets: Number(bsDerived.intangibleAssets) || 0,
            other_non_current_assets:
              Number(bsDerived.otherNonCurrentAssets) || 0,
            total_assets: Number(bsDerived.totalAssets) || 0,
            accounts_payable: Number(bsDerived.accountsPayable) || 0,
            short_term_debt: Number(bsDerived.shortTermDebt) || 0,
            other_current_liabilities:
              Number(bsDerived.otherCurrentLiabilities) || 0,
            total_current_liabilities:
              Number(bsDerived.totalCurrentLiabilities) || 0,
            long_term_debt: Number(bsDerived.longTermDebt) || 0,
            other_non_current_liabilities:
              Number(bsDerived.otherNonCurrentLiabilities) || 0,
            total_liabilities: Number(bsDerived.totalLiabilities) || 0,
            common_equity: Number(bsDerived.commonEquity) || 0,
            retained_earnings: Number(bsDerived.retainedEarnings) || 0,
            other_equity: Number(bsDerived.otherEquity) || 0,
            total_equity: Number(bsDerived.totalEquity) || 0,
          },
          { onConflict: "financial_statement_id" },
        ),
      ]);

      setSaveStatus("Datos guardados exitosamente");

      // 🔔 Registrar actividad global (sobrescribe la anterior)
      activityService.updateActivity(
        "analysis", "Análisis financiero generado");

      // 3. Flujo de caja como proceso secundario
      // saveCashFlowReal(effectiveOrgId, userId, period.y, period.m, cashFlowData)
      // .catch(e => console.error("Error en segundo plano (CashFlow):", e));
    } catch (error) {
      console.error("[Save Debug] Error crítico:", error);
      setSaveStatus(`Error al guardar: ${error.message}`);
    } finally {
      // BLOQUE VITAL: Esto asegura que el botón siempre vuelva a ser morado
      setIsSaving(false);
      setTimeout(() => setSaveStatus(null), 3000);
    }
  };

  async function exportPDF() {
    const templateData: TemplateData = {
      companyName: "Análisis Financiero",
      reportDate: `${new Date().toLocaleDateString(locale === "es" ? "es-ES" : "en-US")} - ${getMonthName(period.m)} ${period.y}`,
      currency: "USD",
      incomeStatement: {
        revenue: isDerived.revenue,
        returnsAllowances: isDerived.returnsAllowances,
        otherIncome: isDerived.otherIncome,
        cogs: isDerived.cogs,
        sellingExpenses: isDerived.sellingExpenses,
        adminGeneralExpenses: isDerived.adminGeneralExpenses,
        rAndD: isDerived.rAndD,
        depreciationAmortization: isDerived.depreciationAmortization,
        otherOperatingExpenses: isDerived.otherOperatingExpenses,
        operatingIncome: isDerived.operatingIncome,
        interestExpense: isDerived.interestExpense,
        otherNonOperating: isDerived.otherNonOperating,
        ebt: isDerived.ebt,
        taxes: isDerived.taxes,
        netIncome: isDerived.netIncome,
        customLines: isDerived.customLines,
      },
      balanceSheet: {
        cash: bsDerived.cash,
        accountsReceivable: bsDerived.accountsReceivable,
        inventory: bsDerived.inventory,
        otherCurrentAssets: bsDerived.otherCurrentAssets,
        totalCurrentAssets: bsDerived.totalCurrentAssets,
        ppeNet: bsDerived.ppeNet,
        intangibleAssets: bsDerived.intangibleAssets,
        otherNonCurrentAssets: bsDerived.otherNonCurrentAssets,
        totalAssets: bsDerived.totalAssets,
        accountsPayable: bsDerived.accountsPayable,
        shortTermDebt: bsDerived.shortTermDebt,
        otherCurrentLiabilities: bsDerived.otherCurrentLiabilities,
        totalCurrentLiabilities: bsDerived.totalCurrentLiabilities,
        longTermDebt: bsDerived.longTermDebt,
        otherNonCurrentLiabilities: bsDerived.otherNonCurrentLiabilities,
        totalLiabilities: bsDerived.totalLiabilities,
        commonEquity: bsDerived.commonEquity,
        retainedEarnings: bsDerived.retainedEarnings,
        otherEquity: bsDerived.otherEquity,
        totalEquity: bsDerived.totalEquity,
        customAssets: bsDerived.customAssets,
        customLiabilities: bsDerived.customLiabilities,
        customEquity: bsDerived.customEquity,
      },
      ratios: ratios,
    };

    const pdfTranslations = {
      [locale]: {
        exportError:
          locale === "es" ? "Error al exportar PDF" : "Error exporting PDF",
        exportSuccess:
          locale === "es"
            ? "PDF exportado exitosamente"
            : "PDF exported successfully",
        noContent:
          locale === "es"
            ? "No hay contenido para exportar"
            : "No content to export",
        generating: locale === "es" ? "Generando PDF..." : "Generating PDF...",
      },
    };

    const handlePDFExport = createPrintHandler({
      dashboardRef,
      chartsRef,
      translations: pdfTranslations,
      locale,
      templateData,
    });

    await handlePDFExport();
    
    //!CAMBIO - HECTOR
    activityService.updateActivity(
      "report",
      "Exportacion PDF realizada",
    );
  }

  function exportExcel() {
    const wb = XLSX.utils.book_new();

    const isRows = [
      ["Partida", "Valor"],
      ["Ingresos", isDerived.revenue],
      ["Devoluciones/Bonif.", isDerived.returnsAllowances],
      ["Otros Ingresos", isDerived.otherIncome],
      ["COGS", isDerived.cogs],
      ["Gastos Venta", isDerived.sellingExpenses],
      ["G&A", isDerived.adminGeneralExpenses],
      ["I+D", isDerived.rAndD],
      ["Depreciación/Amort.", isDerived.depreciationAmortization],
      ["Otros Op.", isDerived.otherOperatingExpenses],
      ["CapEx", isDerived.capex],
      ["Resultado Operativo", isDerived.operatingIncome],
      ["Gasto Intereses", isDerived.interestExpense],
      ["Otros No Op.", isDerived.otherNonOperating],
      ["EBT", isDerived.ebt],
      ["Impuestos", isDerived.taxes],
      ["Utilidad Neta", isDerived.netIncome],
      ...isDerived.customLines.map((l) => [l.name, l.value]),
    ];

    const bsRows = [
      ["Cuenta", "Valor"],
      ["Efectivo", bsDerived.cash],
      ["CxC", bsDerived.accountsReceivable],
      ["Inventario", bsDerived.inventory],
      ["Act. Corr. Otros", bsDerived.otherCurrentAssets],
      ["Act. Corriente Total", bsDerived.totalCurrentAssets],
      ["PPE", bsDerived.ppeNet],
      ["Intangibles", bsDerived.intangibleAssets],
      ["Act. No Corr. Otros", bsDerived.otherNonCurrentAssets],
      ["Activos Totales", bsDerived.totalAssets],
      ["Cuentas por Pagar", bsDerived.accountsPayable],
      ["Deuda CP", bsDerived.shortTermDebt],
      ["Pasivos Corr. Otros", bsDerived.otherCurrentLiabilities],
      ["Pasivos Corrientes Totales", bsDerived.totalCurrentLiabilities],
      ["Deuda LP", bsDerived.longTermDebt],
      ["Pasivos No Corr. Otros", bsDerived.otherNonCurrentLiabilities],
      ["Pasivos Totales", bsDerived.totalLiabilities],
      ["Patrimonio Común", bsDerived.commonEquity],
      ["Utilidades Retenidas", bsDerived.retainedEarnings],
      ["Patrimonio Otros", bsDerived.otherEquity],
      ["Patrimonio Total", bsDerived.totalEquity],
      ...bsDerived.customAssets.map((l) => [l.name, l.value]),
      ...bsDerived.customLiabilities.map((l) => [l.name, l.value]),
      ...bsDerived.customEquity.map((l) => [l.name, l.value]),
    ];

    const ratioRows = [
      ["Indicador", "Valor"],
      ["Razón Corriente", ratios.currentRatio],
      ["Prueba Ácida", ratios.quickRatio],
      ["Razón de Efectivo", ratios.cashRatio],
      ["Endeudamiento (Pasivo/Activo)", ratios.debtRatio],
      ["Deuda/Patrimonio", ratios.debtToEquity],
      ["Multiplicador Patrimonial", ratios.equityMultiplier],
      ["Margen Bruto", ratios.grossMargin],
      ["Margen Operativo", ratios.operatingMargin],
      ["Margen Neto", ratios.netMargin],
      ["ROA", ratios.roa],
      ["ROE", ratios.roe],
      ["Rotación de Activos", ratios.assetTurnover],
      ["DuPont ROE", ratios.dupontROE],
      ["G&A / Util. Bruta", ratios.gaOverGrossProfit],
      ["Cobertura de Intereses (TIE)", ratios.interestCoverage],
      // nuevos del adjunto
      ["Deprec./Beneficio Bruto", ratios.depreciationOverGrossProfit],
      ["Intereses/Beneficio Operativo", ratios.interestOverOperatingIncome],
      ["Ganancia Neta/Ingresos", ratios.netIncomeOverRevenue],
      ["Deuda/Capital Contable", ratios.debtOverEquity],
      ["CapEx/Ganancia Neta", ratios.capexOverNetIncome],
      // CapEx/OpEx
      ["CapEx (monto)", ratios.capexAmount],
      ["OpEx (monto)", ratios.opexAmount],
      ["CapEx/Ingresos", ratios.capexOverRevenue],
      ["OpEx/Ingresos", ratios.opexOverRevenue],
    ];

    const wsIS = XLSX.utils.aoa_to_sheet(isRows);
    const wsBS = XLSX.utils.aoa_to_sheet(bsRows);
    const wsRT = XLSX.utils.aoa_to_sheet(ratioRows);

    XLSX.utils.book_append_sheet(wb, wsIS, "EstadoResultados");
    XLSX.utils.book_append_sheet(wb, wsBS, "BalanceGeneral");
    XLSX.utils.book_append_sheet(wb, wsRT, "Ratios");

    XLSX.writeFile(wb, "resumen-financiero-v2.xlsx");
  }

  const colorAccessor = (i: number) =>
    colorfulCharts ? DEFAULT_COLORS[i % DEFAULT_COLORS.length] : undefined;

  const clearAllData = () => {
    if (confirm(t.confirmClear)) {
      // Resetear Estado de Resultados
      setIsData({
        revenue: 0,
        returnsAllowances: 0,
        otherIncome: 0,
        cogs: 0,
        sellingExpenses: 0,
        adminGeneralExpenses: 0,
        rAndD: 0,
        depreciationAmortization: 0,
        otherOperatingExpenses: 0,
        interestExpense: 0,
        otherNonOperating: 0,
        taxes: 0,
        capex: 0,
        operatingIncome: 0,
        ebt: 0,
        netIncome: 0,
        customLines: [],
      });

      // Resetear Balance General
      setBsData({
        cash: 0,
        accountsReceivable: 0,
        inventory: 0,
        otherCurrentAssets: 0,
        totalCurrentAssets: 0,
        ppeNet: 0,
        intangibleAssets: 0,
        otherNonCurrentAssets: 0,
        totalAssets: 0,
        accountsPayable: 0,
        shortTermDebt: 0,
        otherCurrentLiabilities: 0,
        totalCurrentLiabilities: 0,
        longTermDebt: 0,
        otherNonCurrentLiabilities: 0,
        totalLiabilities: 0,
        commonEquity: 0,
        retainedEarnings: 0,
        otherEquity: 0,
        totalEquity: 0,
        customAssets: [],
        customLiabilities: [],
        customEquity: [],
      });
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-50 to-blue-50 text-slate-900 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl md:text-4xl font-bold tracking-tight bg-gradient-to-r from-[#00005b] to-[#4338ca] bg-clip-text text-transparent">
                Suite Financiera v2 – ER, Balance, Ratios & DuPont
              </h1>
              <p className="text-sm md:text-base text-slate-600">
                Ahora con CapEx y OpEx (montos y ratios), más los indicadores
                adicionales del adjunto.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-white border border-[#00005b]/20 rounded-xl px-3 py-2">
                <Label htmlFor="colorful">{t.colors || "Colores"}</Label>
                <Switch
                  id="colorful"
                  checked={colorfulCharts}
                  onCheckedChange={setColorfulCharts}
                />
              </div>
            </div>
          </div>
        </motion.div>

        <Tabs defaultValue="carga" className="w-full">
          <TabsList className="grid w-full grid-cols-4 bg-gradient-to-r from-[#00005b]/5 to-[#4c1d95]/5 border border-[#00005b]/10">
            <TabsTrigger
              value="carga"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#00005b] data-[state=active]:to-[#4c1d95] data-[state=active]:text-white"
            >
              <Upload className="h-4 w-4 mr-2" />
              {t.loadData}
            </TabsTrigger>
            <TabsTrigger
              value="dashboard"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#00005b] data-[state=active]:to-[#4c1d95] data-[state=active]:text-white"
            >
              <BarChart3 className="h-4 w-4 mr-2" />
              {t.dashboard}
            </TabsTrigger>
            <TabsTrigger
              value="graficos"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#00005b] data-[state=active]:to-[#4c1d95] data-[state=active]:text-white"
            >
              <PieChart className="h-4 w-4 mr-2" />
              {t.charts}
            </TabsTrigger>
            <TabsTrigger
              value="exportar"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#00005b] data-[state=active]:to-[#4c1d95] data-[state=active]:text-white"
            >
              <Download className="h-4 w-4 mr-2" />
              {t.export}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="carga">
            <div className="mb-6">
              <Card className="border-[#00005b]/20 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#00005b] to-[#4c1d95] text-white">
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    Período de Análisis
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="flex gap-4 mb-4">
                    <div className="flex-1">
                      <Label>Mes</Label>
                      <Select
                        value={period.m.toString()}
                        onValueChange={(v) =>
                          setPeriod((p) => ({ ...p, m: Number(v) }))
                        }
                        disabled={isLoading} // Disable during loading
                      >
                        <SelectTrigger className="border-[#00005b]/20 focus:border-[#00005b]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 12 }, (_, i) => (
                            <SelectItem key={i + 1} value={(i + 1).toString()}>
                              {getMonthName(i + 1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1">
                      <Label>Año</Label>
                      <Input
                        type="number"
                        className="border-[#00005b]/20 focus:border-[#00005b]"
                        value={period.y}
                        onChange={(e) =>
                          setPeriod((p) => ({
                            ...p,
                            y: Number(e.target.value),
                          }))
                        }
                        disabled={isLoading} // Disable during loading
                      />
                    </div>
                    <div className="flex items-end">
                      <Button
                        onClick={saveFinancialData}
                        disabled={isSaving || isLoading}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Guardando...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-4 w-4" />
                            Guardar
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {isLoading && (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      <span className="text-sm text-slate-600">
                        Cargando datos...
                      </span>
                    </div>
                  )}

                  {saveStatus && (
                    <p
                      className={`text-sm text-center ${
                        saveStatus.includes("Error")
                          ? "text-red-600"
                          : saveStatus.includes("No hay datos")
                            ? "text-yellow-600"
                            : "text-green-600"
                      }`}
                    >
                      {saveStatus}
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="flex justify-between items-center mb-4">
              <p className="text-sm text-muted-foreground opacity-60">
                {t.testData}
              </p>
              <Button
                variant="destructive"
                onClick={clearAllData}
                className="flex items-center gap-2"
              >
                <Trash2 className="h-4 w-4" />
                {t.clearAllData}
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card className="border-[#00005b]/20 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#00005b] to-[#4c1d95] text-white">
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    {t.incomeStatement}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Field
                    label={t.grossRevenue}
                    value={isData.revenue}
                    onChange={(v) => setIsData((p) => ({ ...p, revenue: v }))}
                  />
                  <Field
                    label={t.returnsAllowances}
                    value={isData.returnsAllowances}
                    onChange={(v) =>
                      setIsData((p) => ({ ...p, returnsAllowances: v }))
                    }
                  />
                  <Field
                    label="Otros Ingresos"
                    value={isData.otherIncome}
                    onChange={(v) =>
                      setIsData((p) => ({ ...p, otherIncome: v }))
                    }
                  />
                  <Separator />
                  <Field
                    label={t.cogs}
                    value={isData.cogs}
                    onChange={(v) => setIsData((p) => ({ ...p, cogs: v }))}
                  />
                  <Separator />
                  <Field
                    label={t.sellingExpenses}
                    value={isData.sellingExpenses}
                    onChange={(v) =>
                      setIsData((p) => ({ ...p, sellingExpenses: v }))
                    }
                  />
                  <Field
                    label={t.adminGeneralExpenses}
                    value={isData.adminGeneralExpenses}
                    onChange={(v) =>
                      setIsData((p) => ({ ...p, adminGeneralExpenses: v }))
                    }
                  />
                  <Field
                    label={t.rAndD}
                    value={isData.rAndD}
                    onChange={(v) => setIsData((p) => ({ ...p, rAndD: v }))}
                  />
                  <Field
                    label={t.depreciationAmortization}
                    value={isData.depreciationAmortization}
                    onChange={(v) =>
                      setIsData((p) => ({ ...p, depreciationAmortization: v }))
                    }
                  />
                  <Field
                    label={t.otherOperatingExpenses}
                    value={isData.otherOperatingExpenses}
                    onChange={(v) =>
                      setIsData((p) => ({ ...p, otherOperatingExpenses: v }))
                    }
                  />
                  <Separator />
                  <Field
                    label="Gasto por Intereses"
                    value={isData.interestExpense}
                    onChange={(v) =>
                      setIsData((p) => ({ ...p, interestExpense: v }))
                    }
                  />
                  <Field
                    label="Otros Ingresos/Gastos No Operativos (neto)"
                    value={isData.otherNonOperating}
                    onChange={(v) =>
                      setIsData((p) => ({ ...p, otherNonOperating: v }))
                    }
                  />
                  <Field
                    label="Impuestos"
                    value={isData.taxes}
                    onChange={(v) => setIsData((p) => ({ ...p, taxes: v }))}
                  />

                  <Separator />
                  <Field
                    label="Gastos de Capital (CapEx) – no P&L"
                    value={isData.capex}
                    onChange={(v) => setIsData((p) => ({ ...p, capex: v }))}
                  />

                  <div className="mt-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium">{t.customLines}</h4>
                      <Button variant="secondary" onClick={addCustomIS}>
                        <Plus className="mr-2 h-4 w-4" />
                        {t.addItem}
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {isData.customLines.map((l, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2">
                          <div className="col-span-6">
                            <Input
                              value={l.name ?? ""}
                              onChange={(e) => {
                                const name = e.target.value;
                                setIsData((p) => {
                                  const arr = [...p.customLines];
                                  arr[idx] = { ...arr[idx], name };
                                  return { ...p, customLines: arr };
                                });
                              }}
                            />
                          </div>
                          <div className="col-span-3">
                            <Input
                              type="number"
                              value={Number.isFinite(l.value) ? l.value : ""}
                              onChange={(e) => {
                                const value =
                                  e.target.value === ""
                                    ? 0
                                    : Number(e.target.value);
                                setIsData((p) => {
                                  const arr = [...p.customLines];
                                  arr[idx] = { ...arr[idx], value };
                                  return { ...p, customLines: arr };
                                });
                              }}
                            />
                          </div>
                          <div className="col-span-3">
                            <Select
                              value={l.affect ?? "expense"}
                              onValueChange={(affect: any) => {
                                setIsData((p) => {
                                  const arr = [...p.customLines];
                                  arr[idx] = { ...arr[idx], affect };
                                  return { ...p, customLines: arr };
                                });
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="income">
                                  Ingreso (+)
                                </SelectItem>
                                <SelectItem value="expense">
                                  Gasto (-)
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-sm border border-[#00005b]/10 bg-gradient-to-br from-white to-blue-50/30">
                <CardHeader className="border-b border-[#00005b]/10">
                  <CardTitle className="text-[#00005b]">
                    Balance General
                  </CardTitle>
                  <CardDescription>
                    Activos, Pasivos y Patrimonio con partidas personalizadas.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <h4 className="font-semibold text-neutral-700">Activos</h4>
                  <Field
                    label="Efectivo y Equivalentes"
                    value={bsData.cash}
                    onChange={(v) => setBsData((p) => ({ ...p, cash: v }))}
                  />
                  <Field
                    label="Cuentas por Cobrar"
                    value={bsData.accountsReceivable}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, accountsReceivable: v }))
                    }
                  />
                  <Field
                    label="Inventario"
                    value={bsData.inventory}
                    onChange={(v) => setBsData((p) => ({ ...p, inventory: v }))}
                  />
                  <Field
                    label="Otros Activos Corrientes"
                    value={bsData.otherCurrentAssets}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, otherCurrentAssets: v }))
                    }
                  />
                  <Field
                    label="Propiedad, Planta y Equipo (neto)"
                    value={bsData.ppeNet}
                    onChange={(v) => setBsData((p) => ({ ...p, ppeNet: v }))}
                  />
                  <Field
                    label="Activos Intangibles"
                    value={bsData.intangibleAssets}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, intangibleAssets: v }))
                    }
                  />
                  <Field
                    label="Otros Activos No Corrientes"
                    value={bsData.otherNonCurrentAssets}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, otherNonCurrentAssets: v }))
                    }
                  />

                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-neutral-500">
                      Activos personalizados
                    </span>
                    <Button variant="secondary" onClick={addCustomAsset}>
                      <Plus className="mr-2 h-4 w-4" />
                      Agregar
                    </Button>
                  </div>
                  {bsData.customAssets.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-9 gap-2">
                      <div className="col-span-6">
                        <Input
                          value={l.name ?? ""}
                          onChange={(e) => {
                            const name = e.target.value;
                            setBsData((p) => {
                              const arr = [...p.customAssets];
                              arr[idx] = { ...arr[idx], name };
                              return { ...p, customAssets: arr };
                            });
                          }}
                        />
                      </div>
                      <div className="col-span-3">
                        <Input
                          type="number"
                          value={Number.isFinite(l.value) ? l.value : ""}
                          onChange={(e) => {
                            const value =
                              e.target.value === ""
                                ? 0
                                : Number(e.target.value);
                            setBsData((p) => {
                              const arr = [...p.customAssets];
                              arr[idx] = { ...arr[idx], value };
                              return { ...p, customAssets: arr };
                            });
                          }}
                        />
                      </div>
                    </div>
                  ))}

                  <Separator className="my-2" />
                  <h4 className="font-semibold text-neutral-700">Pasivos</h4>
                  <Field
                    label="Cuentas por Pagar"
                    value={bsData.accountsPayable}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, accountsPayable: v }))
                    }
                  />
                  <Field
                    label="Deuda de Corto Plazo"
                    value={bsData.shortTermDebt}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, shortTermDebt: v }))
                    }
                  />
                  <Field
                    label="Otros Pasivos Corrientes"
                    value={bsData.otherCurrentLiabilities}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, otherCurrentLiabilities: v }))
                    }
                  />
                  <Field
                    label="Deuda de Largo Plazo"
                    value={bsData.longTermDebt}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, longTermDebt: v }))
                    }
                  />
                  <Field
                    label="Otros Pasivos No Corrientes"
                    value={bsData.otherNonCurrentLiabilities}
                    onChange={(v) =>
                      setBsData((p) => ({
                        ...p,
                        otherNonCurrentLiabilities: v,
                      }))
                    }
                  />

                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-neutral-500">
                      Pasivos personalizados
                    </span>
                    <Button variant="secondary" onClick={addCustomLiability}>
                      <Plus className="mr-2 h-4 w-4" />
                      Agregar
                    </Button>
                  </div>
                  {bsData.customLiabilities.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-9 gap-2">
                      <div className="col-span-6">
                        <Input
                          value={l.name}
                          onChange={(e) => {
                            const name = e.target.value;
                            setBsData((p) => {
                              const arr = [...p.customLiabilities];
                              arr[idx] = { ...arr[idx], name };
                              return { ...p, customLiabilities: arr };
                            });
                          }}
                        />
                      </div>
                      <div className="col-span-3">
                        <Input
                          type="number"
                          value={l.value}
                          onChange={(e) => {
                            const value = Number.parseFloat(
                              e.target.value || "0",
                            );
                            setBsData((p) => {
                              const arr = [...p.customLiabilities];
                              arr[idx] = { ...arr[idx], value };
                              return { ...p, customLiabilities: arr };
                            });
                          }}
                        />
                      </div>
                    </div>
                  ))}

                  <Separator className="my-2" />
                  <h4 className="font-semibold text-neutral-700">Patrimonio</h4>
                  <Field
                    label="Capital/Patrimonio Común"
                    value={bsData.commonEquity}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, commonEquity: v }))
                    }
                  />
                  <Field
                    label="Utilidades Retenidas"
                    value={bsData.retainedEarnings}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, retainedEarnings: v }))
                    }
                  />
                  <Field
                    label="Otros Componentes de Patrimonio"
                    value={bsData.otherEquity}
                    onChange={(v) =>
                      setBsData((p) => ({ ...p, otherEquity: v }))
                    }
                  />

                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-neutral-500">
                      Patrimonio personalizado
                    </span>
                    <Button variant="secondary" onClick={addCustomEquity}>
                      <Plus className="mr-2 h-4 w-4" />
                      Agregar
                    </Button>
                  </div>
                  {bsData.customEquity.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-9 gap-2">
                      <div className="col-span-6">
                        <Input
                          value={l.name}
                          onChange={(e) => {
                            const name = e.target.value;
                            setBsData((p) => {
                              const arr = [...p.customEquity];
                              arr[idx] = { ...arr[idx], name };
                              return { ...p, customEquity: arr };
                            });
                          }}
                        />
                      </div>
                      <div className="col-span-3">
                        <Input
                          type="number"
                          value={l.value}
                          onChange={(e) => {
                            const value = Number.parseFloat(
                              e.target.value || "0",
                            );
                            setBsData((p) => {
                              const arr = [...p.customEquity];
                              arr[idx] = { ...arr[idx], value };
                              return { ...p, customEquity: arr };
                            });
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card className="mt-6 border border-[#00005b]/10 bg-gradient-to-br from-white to-blue-50/30">
              <CardHeader className="border-b border-[#00005b]/10">
                <CardTitle className="text-[#00005b]">
                  Vista previa de cálculos clave
                </CardTitle>
                <CardDescription>
                  Márgenes, utilidad y sumatorias principales (auto-calculadas).
                </CardDescription>
              </CardHeader>
              <CardContent className="grid md:grid-cols-4 gap-4">
                <KPI
                  title="Ventas Netas"
                  value={currency(netSales)}
                  icon={<TrendingUp />}
                />
                <KPI
                  title="Utilidad Bruta"
                  value={currency(grossProfit)}
                  icon={<Calculator />}
                />
                <KPI
                  title="Resultado Operativo"
                  value={currency(isDerived.operatingIncome)}
                  icon={<Calculator />}
                />
                <KPI
                  title="Utilidad Neta"
                  value={currency(isDerived.netIncome)}
                  icon={<Calculator />}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* DASHBOARD */}
          <TabsContent value="dashboard">
            <div ref={dashboardRef} className="mt-6 grid gap-6">
              <div className="grid md:grid-cols-4 gap-4">
                <KPI title="ROE" value={pct(ratios.roe)} icon={<BarChart2 />} />
                <KPI title="ROA" value={pct(ratios.roa)} icon={<BarChart2 />} />
                <KPI
                  title="Razón Corriente"
                  value={(ratios.currentRatio || 0).toFixed(2)}
                  icon={<BarChart2 />}
                />
                <KPI
                  title="Prueba Ácida"
                  value={(ratios.quickRatio || 0).toFixed(2)}
                  icon={<BarChart2 />}
                />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Modelo DuPont (3 pasos)</CardTitle>
                  <CardDescription>
                    Margen Neto × Rotación de Activos × Multiplicador
                    Patrimonial.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-3 gap-4">
                    <KPI
                      title="Margen Neto"
                      value={pct(ratios.parts.netMargin)}
                    />
                    <KPI
                      title="Rotación de Activos"
                      value={(ratios.parts.assetTurnover || 0).toFixed(2) + "×"}
                    />
                    <KPI
                      title="Multiplicador Patrimonial"
                      value={
                        (ratios.parts.equityMultiplier || 0).toFixed(2) + "×"
                      }
                    />
                  </div>
                  <div className="mt-4 text-sm text-neutral-600">
                    ROE (DuPont):{" "}
                    <span className="font-semibold">
                      {pct(ratios.dupontROE)}
                    </span>{" "}
                    — ROE directo:{" "}
                    <span className="font-semibold">{pct(ratios.roe)}</span>
                  </div>
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Endeudamiento</CardTitle>
                    <CardDescription>Estructura de capital.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-2">
                    <Row
                      label="Pasivo / Activo"
                      value={pct(ratios.debtRatio)}
                    />
                    <Row
                      label="Deuda / Patrimonio"
                      value={(ratios.debtToEquity || 0).toFixed(2) + "×"}
                    />
                    <Row
                      label="Cobertura de Intereses (TIE)"
                      value={(ratios.interestCoverage || 0).toFixed(2) + "×"}
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Márgenes</CardTitle>
                    <CardDescription>Bruto, operativo y neto.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-2">
                    <Row label="Margen Bruto" value={pct(ratios.grossMargin)} />
                    <Row
                      label="Margen Operativo"
                      value={pct(ratios.operatingMargin)}
                    />
                    <Row label="Margen Neto" value={pct(ratios.netMargin)} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Indicadores adicionales</CardTitle>
                    <CardDescription>Según hoja adjunta.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-2">
                    <Row
                      label="Depreciación / Beneficio Bruto"
                      value={pct(ratios.depreciationOverGrossProfit)}
                    />
                    <Row
                      label="Intereses / Beneficio Operativo"
                      value={pct(ratios.interestOverOperatingIncome)}
                    />
                    <Row
                      label="Ganancia Neta / Ingresos"
                      value={pct(ratios.netIncomeOverRevenue)}
                    />
                    <Row
                      label="ROE (Gan. Neta / Capital)"
                      value={pct(ratios.roe)}
                    />
                    <Row
                      label="Ratio Deuda / Capital Contable"
                      value={(ratios.debtOverEquity || 0).toFixed(2) + "×"}
                    />
                    <Row
                      label="CapEx / Ganancia Neta"
                      value={pct(ratios.capexOverNetIncome)}
                    />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>CapEx & OpEx</CardTitle>
                  <CardDescription>
                    Montos y relación con Ingresos.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid md:grid-cols-4 gap-4">
                  <KPI
                    title="CapEx (monto)"
                    value={currency(ratios.capexAmount)}
                  />
                  <KPI
                    title="OpEx (monto)"
                    value={currency(ratios.opexAmount)}
                  />
                  <KPI
                    title="CapEx / Ingresos"
                    value={pct(ratios.capexOverRevenue)}
                  />
                  <KPI
                    title="OpEx / Ingresos"
                    value={pct(ratios.opexOverRevenue)}
                  />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* GRAFICOS */}
          <TabsContent value="graficos">
            <div ref={chartsRef} className="mt-6 grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Indicadores Clave (Barra)</CardTitle>
                  <CardDescription>
                    ROE, ROA, márgenes y rotación de activos.
                  </CardDescription>
                </CardHeader>
                <CardContent style={{ width: "100%", height: 360 }}>
                  <ResponsiveContainer>
                    <BarChart data={barData}>
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="value" name="%">
                        {barData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={colorAccessor(index)}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Estructura de Gastos</CardTitle>
                    <CardDescription>
                      Incluye CapEx para referencia.
                    </CardDescription>
                  </CardHeader>
                  <CardContent style={{ width: "100%", height: 320 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={pieExpenses}
                          dataKey="value"
                          nameKey="name"
                          outerRadius={120}
                          label
                        >
                          {pieExpenses.map((_, i) => (
                            <Cell key={i} fill={colorAccessor(i)} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Composición de Activos</CardTitle>
                    <CardDescription>
                      Activos corrientes y no corrientes.
                    </CardDescription>
                  </CardHeader>
                  <CardContent style={{ width: "100%", height: 320 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={pieAssets}
                          dataKey="value"
                          nameKey="name"
                          outerRadius={120}
                          label
                        >
                          {pieAssets.map((_, i) => (
                            <Cell key={i} fill={colorAccessor(i)} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* EXPORTAR */}
          <TabsContent value="exportar">
            <div className="mt-6 grid md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Exportar a PDF</CardTitle>
                  <CardDescription>
                    Resumen ejecutivo con dashboard (incluye CapEx & OpEx).
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2 mb-4">
                    <div className="flex-1">
                      <Label>Mes</Label>
                      <Select
                        value={period.m.toString()}
                        onValueChange={(v) =>
                          setPeriod((p) => ({ ...p, m: Number(v) }))
                        }
                      >
                        <SelectTrigger className="border-[#00005b]/20 focus:border-[#00005b]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 12 }, (_, i) => (
                            <SelectItem key={i + 1} value={(i + 1).toString()}>
                              {getMonthName(i + 1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1">
                      <Label>Año</Label>
                      <Input
                        type="number"
                        className="border-[#00005b]/20 focus:border-[#00005b]"
                        value={period.y}
                        onChange={(e) =>
                          setPeriod((p) => ({
                            ...p,
                            y: Number(e.target.value),
                          }))
                        }
                      />
                    </div>
                    <div className="flex items-end">
                      <Button
                        onClick={saveFinancialData}
                        disabled={isSaving}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Guardando...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-4 w-4" />
                            Guardar
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {saveStatus && (
                    <p
                      className={`text-sm text-center mb-4 ${
                        saveStatus.includes("Error")
                          ? "text-red-600"
                          : saveStatus.includes("No hay datos")
                            ? "text-yellow-600"
                            : "text-green-600"
                      }`}
                    >
                      {saveStatus}
                    </p>
                  )}

                  <Button onClick={exportPDF} className="w-full">
                    <Download className="mr-2 h-4 w-4" /> Descargar PDF
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Exportar a Excel</CardTitle>
                  <CardDescription>
                    Estado de Resultados, Balance y hoja de ratios (con
                    CapEx/OpEx).
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="outline"
                    onClick={exportExcel}
                    className="w-full bg-transparent"
                  >
                    <FileSpreadsheet className="mr-2 h-4 w-4" /> Descargar Excel
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// =============================================================================
// COMPONENTES AUXILIARES
// =============================================================================

/**
 * Componente para campos de entrada numérica
 * @param label - Etiqueta del campo
 * @param value - Valor actual
 * @param onChange - Función para manejar cambios
 */
function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="grid grid-cols-12 items-center gap-2">
      <Label className="col-span-7 md:col-span-8 text-sm">{label}</Label>
      <div className="col-span-5 md:col-span-4">
        <Input
          type="number"
          value={Number.isFinite(value) ? value : ""}
          onChange={(e) =>
            onChange(e.target.value === "" ? 0 : Number(e.target.value))
          }
          className="border-[#00005b]/20 focus:border-[#00005b]"
        />
      </div>
    </div>
  );
}

/**
 * Componente para mostrar KPIs en tarjetas
 * @param title - Título del KPI
 * @param value - Valor a mostrar
 * @param icon - Icono opcional
 */
function KPI({
  title,
  value,
  icon,
}: {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="bg-white/80 border-[#00005b]/10 hover:border-[#00005b]/20 transition-colors">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base text-[#00005b]">{title}</CardTitle>
          {icon && <div className="text-[#00005b]">{icon}</div>}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold text-slate-900">{value}</div>
      </CardContent>
    </Card>
  );
}

/**
 * Componente para filas de datos en tablas
 * @param label - Etiqueta de la fila
 * @param value - Valor a mostrar
 */
function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between text-sm py-1 border-b border-[#00005b]/10 last:border-b-0">
      <span className="text-slate-600">{label}</span>
      <span className="font-semibold text-slate-900">{value}</span>
    </div>
  );
}
