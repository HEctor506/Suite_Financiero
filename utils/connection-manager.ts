"use client"

import React from "react"

// =============================================================================
// GESTOR DE CONEXIÓN ROBUSTA
// =============================================================================
// Sistema integral de manejo de conexiones con reconexión automática,
// circuit breakers, y fallback graceful

import { supabase } from "@/lib/supabase"

// =============================================================================
// TIPOS Y INTERFACES
// =============================================================================

export interface ConnectionStatus {
  isOnline: boolean
  isSupabaseConnected: boolean
  lastSuccessfulConnection: Date | null
  failureCount: number
  circuitBreakerOpen: boolean
  retryAttempt: number
}

export interface RetryConfig {
  maxRetries: number
  baseDelay: number
  maxDelay: number
  backoffMultiplier: number
  circuitBreakerThreshold: number
  circuitBreakerTimeout: number
}

// =============================================================================
// CONFIGURACIÓN POR DEFECTO
// =============================================================================

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 5,
  baseDelay: 1000, // 1 segundo
  maxDelay: 30000, // 30 segundos
  backoffMultiplier: 2,
  circuitBreakerThreshold: 3,
  circuitBreakerTimeout: 60000, // 1 minuto
}

// =============================================================================
// GESTOR DE CONEXIÓN
// =============================================================================

class ConnectionManager {
  private status: ConnectionStatus = {
    isOnline: true,
    isSupabaseConnected: true,
    lastSuccessfulConnection: new Date(),
    failureCount: 0,
    circuitBreakerOpen: false,
    retryAttempt: 0,
  }

  private config: RetryConfig = DEFAULT_RETRY_CONFIG
  private listeners: Array<(status: ConnectionStatus) => void> = []
  private retryTimeouts: Map<string, NodeJS.Timeout> = new Map()
  private circuitBreakerTimeout: NodeJS.Timeout | null = null
  private healthCheckInterval: NodeJS.Timeout | null = null

  constructor(config?: Partial<RetryConfig>) {
    if (config) {
      this.config = { ...DEFAULT_RETRY_CONFIG, ...config }
    }

    this.initializeHealthCheck()
    this.setupNetworkListeners()
  }

  // =============================================================================
  // INICIALIZACIÓN Y CONFIGURACIÓN
  // =============================================================================

  private initializeHealthCheck() {
    // Verificar conexión cada 30 segundos
    this.healthCheckInterval = setInterval(() => {
      this.checkSupabaseConnection()
    }, 30000)

    // Verificación inicial
    this.checkSupabaseConnection()
  }

  private setupNetworkListeners() {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        console.log("[v0] Network back online")
        this.status.isOnline = true
        this.notifyListeners()
        this.checkSupabaseConnection()
      })

      window.addEventListener("offline", () => {
        console.log("[v0] Network went offline")
        this.status.isOnline = false
        this.notifyListeners()
      })

      // Estado inicial de la red
      this.status.isOnline = navigator.onLine
    }
  }

  // =============================================================================
  // VERIFICACIÓN DE CONEXIÓN
  // =============================================================================

  private async checkSupabaseConnection(): Promise<boolean> {
    if (!this.status.isOnline) {
      return false
    }

    try {
      // Hacer una consulta simple para verificar la conexión
      const { error } = await supabase.from("organizations").select("id").limit(1)

      if (!error) {
        this.onConnectionSuccess()
        return true
      } else {
        this.onConnectionFailure("Supabase query failed")
        return false
      }
    } catch (error) {
      this.onConnectionFailure(`Connection check failed: ${error}`)
      return false
    }
  }

  private onConnectionSuccess() {
    const wasDisconnected = !this.status.isSupabaseConnected

    this.status.isSupabaseConnected = true
    this.status.lastSuccessfulConnection = new Date()
    this.status.failureCount = 0
    this.status.retryAttempt = 0

    // Cerrar circuit breaker si estaba abierto
    if (this.status.circuitBreakerOpen) {
      this.status.circuitBreakerOpen = false
      if (this.circuitBreakerTimeout) {
        clearTimeout(this.circuitBreakerTimeout)
        this.circuitBreakerTimeout = null
      }
      console.log("[v0] Circuit breaker closed - connection restored")
    }

    if (wasDisconnected) {
      console.log("[v0] Supabase connection restored")
    }

    this.notifyListeners()
  }

  private onConnectionFailure(reason: string) {
    console.warn(`[v0] Connection failure: ${reason}`)

    this.status.isSupabaseConnected = false
    this.status.failureCount++

    // Abrir circuit breaker si se alcanza el umbral
    if (this.status.failureCount >= this.config.circuitBreakerThreshold && !this.status.circuitBreakerOpen) {
      this.openCircuitBreaker()
    }

    this.notifyListeners()
  }

  private openCircuitBreaker() {
    console.warn("[v0] Circuit breaker opened - too many failures")
    this.status.circuitBreakerOpen = true

    // Programar cierre automático del circuit breaker
    this.circuitBreakerTimeout = setTimeout(() => {
      console.log("[v0] Circuit breaker timeout - attempting to close")
      this.status.circuitBreakerOpen = false
      this.status.failureCount = 0
      this.checkSupabaseConnection()
    }, this.config.circuitBreakerTimeout)
  }

  // =============================================================================
  // OPERACIONES CON REINTENTOS
  // =============================================================================

  async executeWithRetry<T>(
    operation: () => Promise<T>,
    operationName = "operation",
    customConfig?: Partial<RetryConfig>,
  ): Promise<T> {
    const config = customConfig ? { ...this.config, ...customConfig } : this.config

    // Si el circuit breaker está abierto, fallar inmediatamente
    if (this.status.circuitBreakerOpen) {
      throw new Error(`Circuit breaker is open for ${operationName}`)
    }

    let lastError: any = null

    for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
      try {
        console.log(`[v0] Executing ${operationName} - attempt ${attempt}/${config.maxRetries}`)

        const result = await operation()
        this.onConnectionSuccess()
        return result
      } catch (error) {
        lastError = error
        console.warn(`[v0] ${operationName} failed on attempt ${attempt}:`, error)

        this.onConnectionFailure(`${operationName} failed`)

        // Si es el último intento, no esperar
        if (attempt === config.maxRetries) {
          break
        }

        // Calcular delay con backoff exponencial
        const delay = Math.min(config.baseDelay * Math.pow(config.backoffMultiplier, attempt - 1), config.maxDelay)

        console.log(`[v0] Retrying ${operationName} in ${delay}ms`)
        await this.delay(delay)
      }
    }

    // Si llegamos aquí, todos los intentos fallaron
    throw new Error(`${operationName} failed after ${config.maxRetries} attempts: ${lastError?.message || lastError}`)
  }

  // =============================================================================
  // UTILIDADES
  // =============================================================================

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener({ ...this.status })
      } catch (error) {
        console.error("[v0] Error notifying connection listener:", error)
      }
    })
  }

  // =============================================================================
  // API PÚBLICA
  // =============================================================================

  getStatus(): ConnectionStatus {
    return { ...this.status }
  }

  isConnected(): boolean {
    return this.status.isOnline && this.status.isSupabaseConnected && !this.status.circuitBreakerOpen
  }

  addListener(listener: (status: ConnectionStatus) => void): () => void {
    this.listeners.push(listener)

    // Retornar función para remover el listener
    return () => {
      const index = this.listeners.indexOf(listener)
      if (index > -1) {
        this.listeners.splice(index, 1)
      }
    }
  }

  async forceReconnect(): Promise<boolean> {
    console.log("[v0] Forcing reconnection attempt")
    this.status.circuitBreakerOpen = false
    this.status.failureCount = 0
    return await this.checkSupabaseConnection()
  }

  destroy() {
    // Limpiar intervalos y timeouts
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
    }

    if (this.circuitBreakerTimeout) {
      clearTimeout(this.circuitBreakerTimeout)
    }

    this.retryTimeouts.forEach((timeout) => clearTimeout(timeout))
    this.retryTimeouts.clear()

    // Remover listeners de red
    if (typeof window !== "undefined") {
      window.removeEventListener("online", this.setupNetworkListeners)
      window.removeEventListener("offline", this.setupNetworkListeners)
    }

    this.listeners = []
  }
}

// =============================================================================
// INSTANCIA SINGLETON
// =============================================================================

export const connectionManager = new ConnectionManager()

// =============================================================================
// HOOKS Y UTILIDADES PARA REACT
// =============================================================================

export function useConnectionStatus() {
  const [status, setStatus] = React.useState<ConnectionStatus>(connectionManager.getStatus())

  React.useEffect(() => {
    const unsubscribe = connectionManager.addListener(setStatus)
    return unsubscribe
  }, [])

  return {
    ...status,
    forceReconnect: () => connectionManager.forceReconnect(),
    executeWithRetry: connectionManager.executeWithRetry.bind(connectionManager),
  }
}

// Función helper para operaciones de base de datos con reintentos
export async function executeSupabaseOperation<T>(
  operation: () => Promise<T>,
  operationName = "database operation",
): Promise<T> {
  return connectionManager.executeWithRetry(operation, operationName)
}
