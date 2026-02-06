// @ts-nocheck


"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BarChart3,
  TrendingUp,
  Banknote,
  ArrowRight,
  Clock,
  CheckCircle,
  Activity,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { activityService } from "@/components/activityService";


//!CAMBIO - HECTOR
function timeAgo(timestamp: number) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `Hace ${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Hace ${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Hace ${hours}h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days}d`;
}



interface SuiteDashboardProps {
  onSuiteSelect: (suite: string) => void;

  //CAMBIO:
  //? Restringimos el valor a solo "es" o "en".
  // ? Esto evita que alguien pase por error un idioma no soportado como "fr" o "it".
  locale?: "es" | "en";
}

export default function SuiteDashboard({
  onSuiteSelect,
  locale = "es",
}: SuiteDashboardProps) {
  
  const [activities, setActivities] = useState(activityService.getActivities());
  
  //!CAMBIO - HECTOR
  useEffect(() => {
    const update = () => setActivities([...activityService.getActivities()]);
    activityService.subscribe(update);

    const interval = setInterval(update, 1000);
    
    return () => {
      activityService.unsubscribe(update);
      clearInterval(interval);
    };
  }, []);

  // * [SECTION] Configuración de contenidos y textos de la interfaz
  const content = {
    title: "Inducom Analytics Reports",
    subtitle:
      "Suite completa de herramientas de análisis financiero e inteligencia de negocios para la toma de decisiones estratégicas",
    availableSuites: "Suites Disponibles",
    controlPanel: "Panel de Control",
    available: "Disponible",
    comingSoon: "Próximamente",
    mainFeatures: "Características principales:",
    open: "Abrir",
    footer:
      "Desarrollado para Inducom · Diseño centrado en el usuario · Análisis empresarial avanzado",
    suites: {
      financialAnalyzer: {
        name: "Análisis Financiero",
        description:
          "Análisis completo de estados financieros, ratios de liquidez, rentabilidad y endeudamiento. Incluye modelo DuPont y exportación a PDF/Excel.",
        features: [
          "Estados de Resultados",
          "Balance General",
          "Ratios Financieros",
          "Modelo DuPont",
          "Exportación PDF/Excel",
        ],
      },
      cashFlow: {
        name: "Flujo de Caja",
        description:
          "Proyecciones de flujo de caja con escenarios seguros y esperados. Seguimiento de reales vs proyectado con análisis detallado.",
        features: [
          "Proyecciones Seguras/Esperadas",
          "Seguimiento de Reales",
          "Análisis por Cuentas",
          "Importación Excel",
          "Dashboard Gerencial",
        ],
      },
    },
    //OBSERVACION: Hay que quitar los valores quemados que han estado en estos bloques de código.
    //! CAMBIOS POR DATOS REALES - HECTOR
    
    widgets: {
      recentActivity: {
        title: "Actividad Reciente",
        description: "Últimas acciones realizadas en el sistema",
        items: [] as { action: string; time: string }[],
        //OBSERVACION: Osea, no es que se va llenando con actividades, solo son 3 actividades fijas.
        //
      },

      //OBSERVACION: Hay que quitar los valores quemados que han estado en estos bloques de código.
      //Flujo de caja actualizado, análisis financiero generado, Exportacion PDF realizada.


      quickActions: {
        title: "Acciones Rápidas",
        description: "Herramientas de uso frecuente",
        items: [
          { label: "Nuevo Análisis", action: "financial-analyzer" },
          { label: "Flujo de Caja", action: "cash-flow" },
          { label: "Configuración", action: "settings" },
        ],
      },
    },
    

  };

  //! CAMBIO - HECTOR
  content.widgets.recentActivity.items = activities.map((activity) => ({
  action: activity.action,
  time: timeAgo(activity.timestamp),
  }));




  // * [DATA] Estructura de suites vinculada a los IDs que maneja el switch en page.tsx
  const availableSuites = [
    {
      id: "financial-analyzer",
      name: content.suites.financialAnalyzer.name,
      description: content.suites.financialAnalyzer.description,
      icon: BarChart3,
      color: "from-[#00005b] to-[#1e1b4b]",
      features: content.suites.financialAnalyzer.features,
      status: "available",
    },
    {
      id: "cash-flow",
      name: content.suites.cashFlow.name,
      description: content.suites.cashFlow.description,
      icon: Banknote,
      color: "from-[#312e81] to-[#3730a3]",
      features: content.suites.cashFlow.features,
      status: "available",
    },
  ];

  // ! [COMPONENT] SuiteCard: Sub-componente para las tarjetas de navegación
  // ? Recibe 'onSelect' para enviar el ID de la suite hacia el estado 'currentSuite' del padre (page.tsx)
  const SuiteCard = ({
    suite,
    isAvailable = true,
    onSelect,
  }: {
    suite: any;
    isAvailable?: boolean;
    onSelect: (id: string) => void;
  }) => {
    const Icon = suite.icon;
    //HASTA AQUI NOS QUEDAMOS CON EL ANALISIS

    return (
      <Card
        // ! [FIX] Se añade el evento onClick a toda la tarjeta para mejorar la accesibilidad y UX
        onClick={() => isAvailable && onSelect(suite.id)}
        className={`relative overflow-hidden transition-all duration-200 border border-[#00005b]/10 bg-gradient-to-br from-white to-blue-50/30 ${
          isAvailable
            ? "hover:shadow-lg cursor-pointer hover:border-[#00005b]/20 active:scale-[0.99]"
            : "opacity-75 cursor-not-allowed"
        }`}
      >
        <div
          className={`absolute inset-0 bg-gradient-to-br ${suite.color} opacity-5`}
        />
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div
              className={`h-12 w-12 rounded-xl bg-gradient-to-br ${suite.color} text-white grid place-items-center`}
            >
              <Icon className="h-6 w-6" />
            </div>
            <div className="flex items-center gap-2">
              {isAvailable ? (
                <Badge
                  variant="secondary"
                  className="bg-green-100 text-green-700"
                >
                  <CheckCircle className="h-3 w-3 mr-1" />
                  {content.available}
                </Badge>
              ) : (
                <Badge
                  variant="secondary"
                  className="bg-amber-100 text-amber-700"
                >
                  <Clock className="h-3 w-3 mr-1" />
                  {content.comingSoon}
                </Badge>
              )}
            </div>
          </div>
          <CardTitle className="text-xl mt-4">{suite.name}</CardTitle>
          <CardDescription className="text-sm leading-relaxed">
            {suite.description}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            <div>
              <h4 className="text-sm font-medium mb-2">
                {content.mainFeatures}
              </h4>
              <ul className="space-y-1">
                {suite.features.map((feature: string, index: number) => (
                  <li
                    key={index}
                    className="text-sm text-muted-foreground flex items-center gap-2"
                  >
                    <div className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>

            {isAvailable && (
              <Button
                // ! [FIX] stopPropagation evita que el clic en el botón active el evento de la tarjeta dos veces
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(suite.id);
                }}
                className="w-full gap-2 mt-4 bg-[#00005b] hover:bg-[#00005b]/90"
              >
                {content.open} {suite.name}
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  // * [RENDER] Retorno del Dashboard Principal
  return (
  <div className="container mx-auto px-4 py-8 space-y-8">
    {/* Header Central */}
    <div className="text-center space-y-4">
      <h1 className="text-4xl font-bold bg-gradient-to-r from-[#00005b] to-[#4338ca] bg-clip-text text-transparent">
        {content.title}
      </h1>
      <p className="text-xl text-slate-600 max-w-2xl mx-auto">
        {content.subtitle}
      </p>
    </div>

    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-semibold mb-4">
          {content.availableSuites}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {availableSuites.map((suite) => (
            <SuiteCard
              key={suite.id}
              suite={suite}
              isAvailable={suite.status === "available"}
              onSelect={onSuiteSelect}
            />
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-semibold mb-4">
          {content.controlPanel}
        </h2>

        <div className="w-full flex justify-center px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl w-full items-stretch">

            {/* Widget: Actividad Reciente */}
            <Card className="h-full flex flex-col p-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Activity className="h-5 w-5 text-[#00005b]" />
                  {content.widgets.recentActivity.title}
                </CardTitle>
                <CardDescription className="text-sm">
                  {content.widgets.recentActivity.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1">
                <div className="space-y-4">
                  {content.widgets.recentActivity.items.map((item, i) => (
                    <div
                      key={i}
                      className="flex justify-between items-center border-b pb-2 last:border-0"
                    >
                      <span className="text-sm text-slate-600">{item.action}</span>
                      <span className="text-xs text-slate-400">{item.time}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Widget: Métricas Rápidas (DESACTIVADO POR AHORA) */}
            {/*
            <Card className="h-full flex flex-col p-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <TrendingUp className="h-5 w-5 text-[#312e81]" />
                  {content.widgets.quickMetrics.title}
                </CardTitle>
                <CardDescription className="text-sm">
                  {content.widgets.quickMetrics.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <div className="space-y-4">
                  {content.widgets.quickMetrics.items.map((item, i) => (
                    <div key={i} className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">{item.label}</span>
                      <div className="text-right">
                        <div className="text-sm font-bold">{item.value}</div>
                        <div className={`text-xs ${item.isPositive ? "text-green-600" : "text-red-600"}`}>
                          {item.trend}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            */}

            {/* Widget: Acciones Rápidas */}
            <Card className="h-full flex flex-col p-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Zap className="h-5 w-5 text-[#4338ca]" />
                  {content.widgets.quickActions.title}
                </CardTitle>
                <CardDescription className="text-sm">
                  {content.widgets.quickActions.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1">
                <div className="space-y-2">
                  {content.widgets.quickActions.items.map((item, i) => (
                    <Button
                      key={i}
                      variant="outline"
                      className="w-full justify-start gap-2 text-sm"
                      onClick={() => onSuiteSelect(item.action)}
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

          </div>
        </div>
      </div>
    </div>

    <div className="text-center pt-8 border-t">
      <p className="text-sm text-muted-foreground">{content.footer}</p>
    </div>
  </div>
);

}
