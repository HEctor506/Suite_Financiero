"use client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  BarChart3,
  TrendingUp,
  PieChart,
  FileText,
  Settings,
  ChevronDown,
  Building2,
  Calculator,
  Banknote,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface NavigationProps {
  currentSuite: string
  onSuiteChange: (suite: string) => void
}

export default function MainNavigation({ currentSuite, onSuiteChange }: NavigationProps) {
  const suites = [
    {
      id: "financial-analyzer",
      name: "Análisis Financiero",
      description: "Estados financieros y ratios",
      icon: BarChart3,
      color: "bg-blue-500",
      available: true,
    },
    {
      id: "cash-flow",
      name: "Flujo de Caja",
      description: "Proyecciones y seguimiento",
      icon: Banknote,
      color: "bg-green-500",
      available: true,
    },
    {
      id: "budget-planning",
      name: "Planificación Presupuestaria",
      description: "Presupuestos y variaciones",
      icon: Calculator,
      color: "bg-purple-500",
      available: false,
    },
    {
      id: "cost-analysis",
      name: "Análisis de Costos",
      description: "Costos por producto y centro",
      icon: PieChart,
      color: "bg-orange-500",
      available: false,
    },
    {
      id: "performance-kpis",
      name: "KPIs de Rendimiento",
      description: "Indicadores clave de negocio",
      icon: TrendingUp,
      color: "bg-red-500",
      available: false,
    },
  ]

  const currentSuiteData = suites.find((s) => s.id === currentSuite)

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        {/* Logo and Company */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white grid place-items-center font-bold text-lg">
              I
            </div>
            <div>
              <div className="text-lg font-semibold">Inducom Analytics</div>
              <div className="text-xs text-muted-foreground">Reportes e Inteligencia de Negocios</div>
            </div>
          </div>
        </div>

        {/* Suite Selector - HubSpot Style */}
        <div className="flex items-center gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2 min-w-[200px] justify-between bg-transparent">
                <div className="flex items-center gap-2">
                  {currentSuiteData && (
                    <>
                      <div className={`h-3 w-3 rounded-full ${currentSuiteData.color}`} />
                      <span className="font-medium">{currentSuiteData.name}</span>
                    </>
                  )}
                </div>
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel className="flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Suites de Análisis
              </DropdownMenuLabel>
              <DropdownMenuSeparator />

              {suites.map((suite) => {
                const Icon = suite.icon
                return (
                  <DropdownMenuItem
                    key={suite.id}
                    onClick={() => suite.available && onSuiteChange(suite.id)}
                    className={`p-3 cursor-pointer ${!suite.available ? "opacity-50" : ""}`}
                    disabled={!suite.available}
                  >
                    <div className="flex items-start gap-3 w-full">
                      <div
                        className={`h-8 w-8 rounded-lg ${suite.color} text-white grid place-items-center flex-shrink-0`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{suite.name}</span>
                          {!suite.available && (
                            <Badge variant="secondary" className="text-xs">
                              Próximamente
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{suite.description}</p>
                      </div>
                    </div>
                  </DropdownMenuItem>
                )
              })}

              <DropdownMenuSeparator />
              <DropdownMenuItem className="p-3">
                <div className="flex items-center gap-3 w-full text-muted-foreground">
                  <Settings className="h-4 w-4" />
                  <span className="text-sm">Configuración de Suites</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Quick Actions */}
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm">
              <FileText className="h-4 w-4 mr-2" />
              Reportes
            </Button>
            <Button variant="ghost" size="sm">
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  )
}
