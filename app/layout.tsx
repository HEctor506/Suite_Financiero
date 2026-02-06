import type React from "react"
import type { Metadata } from "next"
//import { Geist, Geist_Mono } from "next/font/google"

//Fuentes Locales: Al cambiar la importación a from "geist/font", eliminamos la dependencia de Google Fonts que estaba causando el error de compilación.
//import { GeistSans as geistSans, GeistMono as geistMono } from "geist/font"

//Al separar las importaciones en /sans y /mono, utilizas la estructura recomendada actual de la librería y el editor dejará de tachar el código.
import { GeistSans as geistSans } from "geist/font/sans"
import { GeistMono as geistMono } from "geist/font/mono"

import { AuthProvider } from "@/context/AuthContext"
import { ErrorBoundary } from "../components/error-boundary"
import { FallbackWrapper } from "../components/fallback-wrapper"
import { ConnectionStatusIndicator } from "../components/connection-status-indicator"
import "./globals.css"

//const geistSans = Geist({
  //variable: "--font-geist-sans",
  //subsets: ["latin"],
//})

//const geistMono = Geist_Mono({
  //variable: "--font-geist-mono",
  //subsets: ["latin"],
//})

export const metadata: Metadata = {
  title: "Inducom Analytics Reports",
  description:
    "Suite completa de análisis financiero y business intelligence - Análisis Financiero, Flujo de Caja, y más",
  generator: "v0.dev",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased">
        <ErrorBoundary>
          <FallbackWrapper>
            <AuthProvider>
              {children}
              <ConnectionStatusIndicator />
            </AuthProvider>
          </FallbackWrapper>
        </ErrorBoundary>
      </body>
    </html>
  )
}
