// @ts-nocheck

"use client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/context/AuthContext"
import {
  BarChart3,
  Banknote,
  Home,
  Settings,
  Bell,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  Building2,
  Megaphone,
  Menu,
  X,
  LogOut,
} from "lucide-react"
import { useState } from "react"

interface SidebarNavigationProps {
  currentSuite: string
  onSuiteChange: (suite: string) => void
  isCollapsed?: boolean
  onToggleCollapse?: () => void
}

export default function SidebarNavigation({
  currentSuite,
  onSuiteChange,
  isCollapsed = false,
  onToggleCollapse,
}: SidebarNavigationProps) {
  const [expandedSuites, setExpandedSuites] = useState<string[]>(["financial-suite"])
  const { user, userProfile, signOut } = useAuth() // Added signOut from useAuth

  const getUserDisplayName = () => {
    // intenta: perfil.full_name → metadata.full_name/name → email
    const meta = user?.user_metadata || {}
    const fromProfile =
      typeof userProfile?.full_name === "string" && userProfile.full_name.trim() ? userProfile.full_name.trim() : ""
    const fromMeta =
      (typeof meta.full_name === "string" && meta.full_name.trim()) ||
      (typeof meta.name === "string" && meta.name.trim()) ||
      ""
    if (fromProfile) return fromProfile
    if (fromMeta) return fromMeta
    if (user?.email) return user.email.split("@")[0]
    return ""
  }

  const getUserRole = () => {
    // acepta: cargo | job_title | position tanto en profile como en user_metadata
    const meta = user?.user_metadata || {}

    const fromProfile =
      (typeof userProfile?.cargo === "string" && userProfile.cargo.trim()) ||
      (typeof userProfile?.job_title === "string" && userProfile.job_title.trim()) ||
      (typeof userProfile?.position === "string" && userProfile.position.trim()) ||
      ""

    const fromMeta =
      (typeof meta.cargo === "string" && meta.cargo.trim()) ||
      (typeof meta.job_title === "string" && meta.job_title.trim()) ||
      (typeof meta.position === "string" && meta.position.trim()) ||
      ""

    return fromProfile || fromMeta || "Sin cargo asignado"
  }

  const getUserInitials = () => {
    const name = getUserDisplayName()
    if (name === "Usuario") return "U"
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const navigationItems = [
    {
      id: "dashboard",
      name: "Dashboard",
      icon: Home,
      color: "text-blue-300",
      type: "main",
    },
    {
      id: "separator-1",
      type: "separator",
    },
    {
      id: "financial-suite",
      name: "Suite Financiera",
      icon: Building2,
      color: "text-blue-400",
      available: true,
      type: "suite",
      hasSubmenu: true,
      submenu: [
        {
          id: "financial-analyzer",
          name: "Análisis de Estados Financieros",
          icon: BarChart3,
          color: "text-blue-300",
          available: true,
        },
        {
          id: "cash-flow",
          name: "Análisis de Flujo Proyectado",
          icon: Banknote,
          color: "text-blue-300",
          available: true,
        },
      ],
    },
    {
      id: "marketing-suite",
      name: "Suite de Marketing",
      icon: Megaphone,
      color: "text-purple-400",
      available: false,
      type: "suite",
    },
    {
      id: "separator-2",
      type: "separator",
    },
    {
      id: "settings",
      name: "Configuración",
      icon: Settings,
      color: "text-slate-400",
      type: "main",
    },
    {
      id: "help",
      name: "Ayuda",
      icon: HelpCircle,
      color: "text-slate-400",
      type: "main",
    },
  ]

  const handleItemClick = (item: any) => {
    if (isCollapsed && item.hasSubmenu) {
      onToggleCollapse?.()
      setExpandedSuites((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]))
    } else if (item.hasSubmenu) {
      setExpandedSuites((prev) => (prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]))
    } else if (item.available !== false) {
      onSuiteChange(item.id)
    }
  }

  const handleSubmenuClick = (submenuItem: any) => {
    if (submenuItem.available !== false) {
      onSuiteChange(submenuItem.id)
    }
  }

  const handleLogout = async () => {
    try {
      await signOut()
    } catch (error) {
      console.error("Error logging out:", error)
    }
  }

  return (
    <TooltipProvider>
      <div
        className={`fixed left-0 top-0 h-screen bg-gradient-to-b from-[#00005b] to-[#000040] text-white flex flex-col transition-all duration-300 border-r border-[#1a1a5b] z-40 ${
          isCollapsed ? "w-16" : "w-64"
        }`}
      >
        <div className="p-4 border-b border-[#1a1a5b]/50">
          <div className={`flex items-center ${isCollapsed ? "flex-col gap-2" : "justify-between"}`}>
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 text-white grid place-items-center font-bold text-sm flex-shrink-0 shadow-lg">
                I
              </div>
              {!isCollapsed && (
                <div>
                  <div className="text-sm font-semibold text-white">Inducom Analytics</div>
                  <div className="text-xs text-blue-200">Inteligencia de Negocios</div>
                </div>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleCollapse}
              className="text-blue-200 hover:text-white hover:bg-blue-600/20 rounded-lg p-1 h-8 w-8"
            >
              {isCollapsed ? <Menu className="h-4 w-4" /> : <X className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <nav className="flex-1 py-2 overflow-y-auto">
          <div className="space-y-0.5 px-2">
            {navigationItems.map((item) => {
              if (item.type === "separator") {
                return <div key={item.id} className="my-3 mx-2 border-t border-[#1a1a5b]/50" />
              }

              const Icon = item.icon
              const isActive = currentSuite === item.id
              const isDisabled = item.available === false
              const isExpanded = expandedSuites.includes(item.id)

              const buttonContent = (
                <Button
                  variant="ghost"
                  size={isCollapsed ? "sm" : "default"}
                  onClick={() => handleItemClick(item)}
                  disabled={isDisabled}
                  className={`
                    w-full justify-start gap-3 h-10 px-3 text-left font-normal rounded-lg transition-all duration-200
                    ${
                      isActive
                        ? "bg-blue-600/30 text-white shadow-sm border-r-2 border-blue-400"
                        : "text-blue-100 hover:bg-blue-600/20 hover:text-white"
                    }
                    ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}
                    ${isCollapsed ? "px-2 justify-center" : ""}
                  `}
                >
                  <Icon className={`h-4 w-4 flex-shrink-0 ${item.color || "text-blue-300"}`} />
                  {!isCollapsed && (
                    <div className="flex items-center justify-between w-full">
                      <span className="truncate text-sm">{item.name}</span>
                      <div className="flex items-center gap-2">
                        {isDisabled && (
                          <Badge variant="secondary" className="text-xs bg-purple-600/50 text-purple-200 border-0">
                            Próx.
                          </Badge>
                        )}
                        {item.hasSubmenu && (
                          <div className="text-blue-300">
                            {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </Button>
              )

              const submenuContent = item.hasSubmenu && isExpanded && !isCollapsed && (
                <div className="ml-6 mt-1 space-y-0.5">
                  {item.submenu?.map((submenuItem: any) => {
                    const SubmenuIcon = submenuItem.icon
                    const isSubmenuActive = currentSuite === submenuItem.id
                    const isSubmenuDisabled = submenuItem.available === false

                    return (
                      <Button
                        key={submenuItem.id}
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSubmenuClick(submenuItem)}
                        disabled={isSubmenuDisabled}
                        className={`
                          w-full justify-start gap-3 h-8 px-3 text-left font-normal rounded-md transition-all duration-200
                          ${
                            isSubmenuActive
                              ? "bg-blue-500/30 text-white shadow-sm"
                              : "text-blue-200 hover:bg-blue-600/20 hover:text-white"
                          }
                          ${isSubmenuDisabled ? "opacity-50 cursor-not-allowed" : ""}
                        `}
                      >
                        <SubmenuIcon className={`h-3 w-3 flex-shrink-0 ${submenuItem.color || "text-blue-300"}`} />
                        <span className="truncate text-xs">{submenuItem.name}</span>
                      </Button>
                    )
                  })}
                </div>
              )

              if (isCollapsed) {
                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger asChild>{buttonContent}</TooltipTrigger>
                    <TooltipContent side="right" className="bg-[#00005b] text-white border-[#1a1a5b]">
                      <div className="flex items-center gap-2">
                        <span>{item.name}</span>
                        {isDisabled && (
                          <Badge variant="secondary" className="text-xs">
                            Próximamente
                          </Badge>
                        )}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                )
              }

              return (
                <div key={item.id}>
                  {buttonContent}
                  {submenuContent}
                </div>
              )
            })}
          </div>
        </nav>

        <div className="p-4 border-t border-[#1a1a5b]/50 bg-[#00005b]/50">
          <div className="flex items-center gap-3">
            <Avatar className={`${isCollapsed ? "h-8 w-8" : "h-10 w-10"} flex-shrink-0`}>
              <AvatarImage src="/placeholder.svg?height=40&width=40" alt={getUserDisplayName()} />
              <AvatarFallback className="bg-blue-600 text-white text-sm">{getUserInitials()}</AvatarFallback>
            </Avatar>
            {!isCollapsed && (
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-white truncate">{getUserDisplayName()}</div>
                <div className="text-xs text-blue-200 truncate">{getUserRole()}</div>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="text-blue-200 hover:text-white hover:bg-blue-600/20 rounded-lg flex-shrink-0 h-8 w-8 p-0"
              >
                <Bell className="h-4 w-4" />
              </Button>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleLogout}
                    className="text-blue-200 hover:text-white hover:bg-red-600/20 rounded-lg flex-shrink-0 h-8 w-8 p-0"
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right" className="bg-[#00005b] text-white border-[#1a1a5b]">
                  Cerrar Sesión
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}
