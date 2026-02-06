"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import SidebarNavigation from "@/components/sidebar-navigation";
import SuiteDashboard from "@/components/suite-dashboard";
import FinancialAnalyzerAppV2 from "@/components/financial-analyzer";
import CashFlowApp from "@/components/cash-flow-app";
import UserSettings from "@/components/user-settings";
import { Loader2 } from "lucide-react";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  //const [currentSuite, setCurrentSuite] = useState<string>("dashboard");
  //CAMBIO:
  // ? Leemos el localStorage antes del primer renderizado para evitar el reset al Dashboard.

  const [currentSuite, setCurrentSuite] = useState<string>(() => {
    // ! Evitar que el proceso de pre-renderizado en el servidor falle al no encontrar el localStorage.
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("inducom_current_suite");
      return saved ? saved : "dashboard";
    }
    return "dashboard";
  });

  //const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  //CAMBIO:
  //Memoria para el menú 
  // ? Recuperamos la preferencia de visualización del usuario para evitar que el menú lateral salte de nuevo al recargar.
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("inducom_sidebar_collapsed");
      return saved === "true"; // Si en el disco dice "true", devolvemos el valor true
    }
    return false;
  });

  //const [locale, setLocale] = useState<"es" | "en">("es");
  //CAMBIO:
  //Memoria para el idioma 
  // ? Carga la preferencia de idioma al iniciar para evitar que la interfaz parpadee o se resetee.
  const [locale, setLocale] = useState<"es" | "en">(() =>{
    if (typeof window !== "undefined"){
      const saved = localStorage.getItem("inducom_locale") as "es" | "en";
      return saved ? saved : "es"
    }
    return "es"; 
  });


  //CAMBIO:
  // * Cada vez que currentSuite cambie, lo anotamos en localStorage
  // ? Este efecto registra cada cambio de suite en tiempo real.
  useEffect(() => {
    if (currentSuite) {
      localStorage.setItem("inducom_current_suite", currentSuite);
    }
  }, [currentSuite]);

  // ! Guardar estado del menú
  // ? Garantiza que la preferencia del menú lateral (abierto/cerrado) se mantenga tras recargar la página.
  useEffect(() =>{
    localStorage.setItem("inducom_sidebar_collapsed", String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  //! Guardar preferencia del idioma
  //? Registra la elección de idioma (es/en) para que la interfaz no vuelva al español por defecto.
  useEffect(() => {
    localStorage.setItem("inducom_locale", locale);
  }, [locale]);


  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth/login");
    }
  }, [user, loading, router]);

  /* if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-[#00005b]" />
          <p className="text-slate-600">Cargando...</p>
        </div>
      </div>
    )
  }
*/
  //CAMBIO:
  // ! SESIÓN ESTABLE: Bloqueo de seguridad para evitar datos vacíos al refrescar (F5)
  // ? Este bloque garantiza que el usuario vea la marca Inducom mientras Supabase valida su identidad

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-[#00005b]" />
          <p className="text-sm font-medium text-slate-600">
            Verificando sesión Inducom...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const handleSuiteChange = (suite: string) => {
    setCurrentSuite(suite);
  };

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  const handleLocaleChange = (newLocale: "es" | "en") => {
    setLocale(newLocale);
  };

  const renderCurrentSuite = () => {
    switch (currentSuite) {
      case "financial-analyzer":
        return <FinancialAnalyzerAppV2 locale={locale} />;
      case "cash-flow":
        return <CashFlowApp locale={locale} />;
      case "settings":
        return (
          <UserSettings
            onBack={() => setCurrentSuite("dashboard")}
            isCollapsed={isSidebarCollapsed}
          />
        );
      case "dashboard":
      default:
        return (
          <SuiteDashboard onSuiteSelect={handleSuiteChange} locale={locale} />
        );
    }
  };

  const getPageTitle = () => {
    const titles = {
      es: {
        dashboard: "Dashboard Principal",
        "financial-analyzer": "Análisis Financiero",
        "cash-flow": "Flujo de Caja",
        "budget-planning": "Planificación Presupuestaria",
        "cost-analysis": "Análisis de Costos",
        "performance-kpis": "KPIs de Rendimiento",
      },
      en: {
        dashboard: "Main Dashboard",
        "financial-analyzer": "Financial Analysis",
        "cash-flow": "Cash Flow",
        "budget-planning": "Budget Planning",
        "cost-analysis": "Cost Analysis",
        "performance-kpis": "Performance KPIs",
      },
    };
    return (
      titles[locale][currentSuite as keyof typeof titles.es] ||
      titles[locale].dashboard
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 relative">
      <SidebarNavigation
        currentSuite={currentSuite}
        onSuiteChange={handleSuiteChange}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        locale={locale}
        onLocaleChange={handleLocaleChange}
      />
      <div
        className={`${isSidebarCollapsed ? "ml-16" : "ml-64"} flex flex-col min-h-screen transition-all duration-300`}
      >
        {currentSuite !== "settings" && (
          <header className="h-16 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 flex items-center px-8 shadow-sm sticky top-0 z-10">
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-4">
                <h1 className="text-xl font-semibold text-slate-900">
                  {getPageTitle()}
                </h1>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-sm text-slate-600">
                  {new Date().toLocaleDateString(
                    locale === "es" ? "es-ES" : "en-US",
                    {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    },
                  )}
                </div>
              </div>
            </div>
          </header>
        )}
        <main
          className={
            currentSuite === "settings" ? "" : "flex-1 bg-slate-50 p-6"
          }
        >
          <div className={currentSuite === "settings" ? "" : "max-w-full"}>
            {renderCurrentSuite()}
          </div>
        </main>
      </div>
    </div>
  );
}
