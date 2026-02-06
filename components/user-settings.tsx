"use client"

import { useState, useEffect, useRef } from "react"
import type React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { User, Mail, Phone, Briefcase, Save, ArrowLeft, Camera, Upload, AlertCircle, CheckCircle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/context/AuthContext"
import { createClient, supabase } from "@/lib/supabase"

interface UserSettingsProps {
  onBack: () => void
  isCollapsed?: boolean
}


export default function UserSettings({ onBack, isCollapsed = false }: UserSettingsProps) {
  // 🔹 Usamos SOLO el AuthProvider
  const { user, userProfile, refreshProfile, updateProfile, loading } = useAuth()

  // Estado local del formulario
  const [fullName, setFullName] = useState("")
  const [previewAvatar, setPreviewAvatar] = useState<string | null>(null);

  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [position, setPosition] = useState("")
  const [department, setDepartment] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Poblar el form desde el perfil del AuthProvider
  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.full_name ?? "")
      setEmail(userProfile.email ?? user?.email ?? "")
      setPhone((userProfile as any).phone ?? "")
      setPosition((userProfile as any).position ?? "")
      setDepartment((userProfile as any).department ?? "")
    } else if (user) {
      // Si aún no hay perfil cargado, lo pedimos al provider
      refreshProfile()
    }
  }, [userProfile, user, refreshProfile])

//!CAMBIO  -  HECTOR
    const validateForm = () => {
    if (!fullName.trim()) {
      setMessage({ type: "error", text: "El nombre completo es obligatorio." });
      return false;
    }
    if (!position.trim()) {
      setMessage({ type: "error", text: "El cargo es obligatorio." });
      return false;
    }
    if (!phone.trim()) {
      setMessage({ type: "error", text: "El teléfono es obligatorio." });
      return false;
    }
    if (!department.trim()) {
      setMessage({ type: "error", text: "El departamento es obligatorio." });
      return false;
    }

  return true;


  };

  //!CAMBIO  -  HECTOR

  // Guardar cambios: usa updateProfile del AuthProvider (pasa por RLS correctamente)
  const handleSave = async () => {
    if (!validateForm()) return; // ⛔ Si algo falta, se detiene aquí

    try {
      setIsSaving(false);
      setMessage(null);


    // let avatarUrl = userProfile?.avatar_url || null

    // // ✅ Si el usuario seleccionó una nueva imagen, subirla
    // const file = fileInputRef.current?.files?.[0]

    // if (!user) {
    //   setMessage({ type: "error", text: "Usuario no autenticado" })
    //   return
    // }

    // if (file) {
    //   setIsUploadingAvatar(true)

    //   const fileExt = file.name.split(".").pop()
    //   const fileName = `${user.id}.${fileExt}`

    //   const { error: uploadError } = await supabase.storage
    //     .from("avatars")
    //     .upload(fileName, file, { upsert: true })

    //   if (uploadError) {
    //     setIsUploadingAvatar(false)
    //     setMessage({ type: "error", text: "Error subiendo la imagen" })
    //     return
    //   }

    //   const { data } = supabase.storage.from("avatars").getPublicUrl(fileName)
    //   avatarUrl = data.publicUrl
    //   setIsUploadingAvatar(false)
    // }


      await updateProfile({
        full_name: fullName,
        phone,
        position,
        department,
      
      });
      await refreshProfile();

      setMessage({ type: "success", text: "Perfil actualizado correctamente." });
      
    } catch (error) {
      console.error(error)
      setMessage({ type: "error", text: "Error al guardar los cambios." });
    } finally {
      setIsSaving(true);// se queda 1 segundo como querías
    }
  };  

//!CAMBIO  -  HECTOR
const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!user) {
    setMessage({ type: "error", text: "Debes iniciar sesión" })
    return
  }

  if (file.size > 2 * 1024 * 1024) {
    setMessage({ type: "error", text: "La imagen supera los 2MB permitidos." });
    return;
  }

  const localUrl = URL.createObjectURL(file);

  setPreviewAvatar(localUrl); // 👈 MUESTRA LA IMAGEN AL INSTANTE
  setMessage({ type: "success", text: "Imagen cargada. Guarda los cambios para aplicar." });
};



  if (loading) {
    return (
      <div className="p-6 bg-gradient-to-br from-slate-50 to-blue-50 min-h-full">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00005b] mx-auto mb-4"></div>
              <p className="text-slate-600">Cargando configuración…</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="p-6 bg-gradient-to-br from-slate-50 to-blue-50 min-h-full">
        <div className="max-w-4xl mx-auto">
          <Alert>
            <AlertDescription>Debes iniciar sesión para ver tu perfil.</AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 bg-gradient-to-br from-slate-50 to-blue-50 min-h-full">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-[#00005b] hover:bg-[#00005b]/10 mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver al Dashboard
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-[#00005b]">Configuración de Usuario</h1>
            <p className="text-slate-600">Gestiona tu información personal y configuración de cuenta</p>
          </div>
        </div>

        {message && (
          <Alert
            className={`mb-6 ${message.type === "success" ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}
          >
            {message.type === "success" ? (
              <CheckCircle className="h-4 w-4 text-green-600" />
            ) : (
              <AlertCircle className="h-4 w-4 text-red-600" />
            )}
            <AlertDescription className={message.type === "success" ? "text-green-800" : "text-red-800"}>
              {message.text}
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-6">
          {/* Foto de perfil */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-gradient-to-r from-[#00005b] to-[#000080] text-white rounded-t-lg">
              <div className="flex items-center gap-3">
                <Camera className="h-5 w-5" />
                <div>
                  <CardTitle>Foto de Perfil</CardTitle>
                  <CardDescription className="text-blue-100">Actualiza tu imagen de perfil</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex items-center gap-6">
                <Avatar className="h-24 w-24">
                  <AvatarImage
                    src={previewAvatar || (userProfile as any)?.avatar_url || "/placeholder.svg"}
                    alt={fullName}
                  />

                  <AvatarFallback className="text-lg bg-[#00005b] text-white">
                    {(fullName || email || "U")
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-2">
                  <p className="text-sm text-slate-600">Sube una imagen JPG, PNG o GIF. Tamaño máximo 2MB.</p>
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    className="border-[#00005b] text-[#00005b] hover:bg-[#00005b]/10"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    {isUploadingAvatar ? "Subiendo..." : "Cambiar Foto"}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Información personal */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="bg-gradient-to-r from-[#00005b] to-[#000080] text-white rounded-t-lg">
              <div className="flex items-center gap-3">
                <User className="h-5 w-5" />
                <div>
                  <CardTitle>Información Personal</CardTitle>
                  <CardDescription className="text-blue-100">
                    Actualiza tus datos personales y de contacto
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-[#00005b] font-medium">
                    Nombre Completo
                  </Label>
                  <Input
                    id="name"
                    value={fullName}
                    placeholder= "Nombre completo"
                    onChange={(e) => setFullName(e.target.value)}
                    className="border-slate-300 focus:border-[#00005b] focus:ring-[#00005b]"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="position" className="text-[#00005b] font-medium">
                    Cargo
                  </Label>
                  <Input
                    id="position"
                    value={position}
                    placeholder="Cargo" 
                    onChange={(e) => setPosition(e.target.value)}
                    className="border-slate-300 focus:border-[#00005b] focus:ring-[#00005b]"
                  />
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-[#00005b] font-medium flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    Correo Electrónico
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    placeholder="Email"
                    className="border-slate-300 bg-slate-50 text-slate-500"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-[#00005b] font-medium flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    Teléfono
                  </Label>
                  <Input
                    id="phone"
                    value={phone}
                    placeholder="Teléfono"
                    onChange={(e) => setPhone(e.target.value)}
                    className="border-slate-300 focus:border-[#00005b] focus:ring-[#00005b]"
                  />
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="department" className="text-[#00005b] font-medium flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    Departamento
                  </Label>
                  <Input
                    id="department"
                    value={department}
                    placeholder="Departamento"
                    onChange={(e) => setDepartment(e.target.value)}
                    className="border-slate-300 focus:border-[#00005b] focus:ring-[#00005b]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company" className="text-[#00005b] font-medium">
                    Empresa
                  </Label>
                  <Input
                    id="company"
                    placeholder="Empresa"
                    className="border-slate-300 bg-slate-50 text-slate-500"
                    title="La empresa se gestiona a nivel organizacional"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Guardar */}
          <div className="flex justify-end">
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-[#00005b] hover:bg-[#000080] text-white px-8 py-2 rounded-lg shadow-sm"
            >
              <Save className="h-4 w-4 mr-2" />
              {isSaving ? "Guardando..." : "Guardar Cambios"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
