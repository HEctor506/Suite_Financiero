// =============================================================================
// FORMULARIO DE INICIO DE SESIÓN
// =============================================================================
// Componente para el inicio de sesión de usuarios

"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/context/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Mail, Lock } from "lucide-react"

type LoginFormProps = {}

export function LoginForm({}: LoginFormProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { signIn } = useAuth()
  const router = useRouter()

  const labels = {
    title: "Iniciar Sesión",
    subtitle: "Accede a tu cuenta de Inducom Analytics",
    email: "Correo Electrónico",
    password: "Contraseña",
    signIn: "Iniciar Sesión",
    signUp: "Crear Cuenta",
    noAccount: "¿No tienes cuenta?",
    invalidCredentials: "Credenciales inválidas",
    emailRequired: "El correo electrónico es requerido",
    passwordRequired: "La contraseña es requerida",
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    // Validación básica
    if (!email) {
      setError(labels.emailRequired)
      setLoading(false)
      return
    }

    if (!password) {
      setError(labels.passwordRequired)
      setLoading(false)
      return
    }

    try {
      const { error } = await signIn(email, password)

      if (error) {
        setError(labels.invalidCredentials)
      } else {
        router.push("/")
      }
    } catch (err) {
      setError(labels.invalidCredentials)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-12 h-12 bg-gradient-to-r from-[#00005b] to-[#4338ca] rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-xl">I</span>
          </div>
          <CardTitle className="text-2xl font-bold text-[#00005b]">{labels.title}</CardTitle>
          <CardDescription>{labels.subtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">{labels.email}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 border-[#00005b]/20 focus:border-[#00005b]"
                  placeholder="usuario@inducom.com"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{labels.password}</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 border-[#00005b]/20 focus:border-[#00005b]"
                  disabled={loading}
                />
              </div>
            </div>

            <Button type="submit" className="w-full bg-[#00005b] hover:bg-[#1e1b4b] text-white" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {labels.signIn}
                </>
              ) : (
                labels.signIn
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              {labels.noAccount}{" "}
              <button
                onClick={() => router.push("/auth/signup")}
                className="text-[#00005b] hover:underline font-medium"
              >
                {labels.signUp}
              </button>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
