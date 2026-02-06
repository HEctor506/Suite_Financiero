/**
 * UUID validation utilities to prevent database errors
 */

export function isValidUUID(uuid: string): boolean {
  if (!uuid || typeof uuid !== "string") return false

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(uuid)
}

export function isOfflineId(id: string): boolean {
  return id === "offline-org" || id === "fallback-org-id" || id.startsWith("offline-") || id.startsWith("fallback-")
}

export function validateOrganizationId(orgId: string | null): {
  isValid: boolean
  canUseInDatabase: boolean
  reason?: string
} {
  if (!orgId) {
    return { isValid: false, canUseInDatabase: false, reason: "Organization ID is null" }
  }

  if (isOfflineId(orgId)) {
    return { isValid: true, canUseInDatabase: false, reason: "Offline mode - cannot use in database operations" }
  }

  if (!isValidUUID(orgId)) {
    return { isValid: false, canUseInDatabase: false, reason: "Invalid UUID format" }
  }

  return { isValid: true, canUseInDatabase: true }
}

export function sanitizeUUIDForDatabase(uuid: string | null): string | null {
  if (!uuid) return null

  if (isOfflineId(uuid)) {
    console.warn(`[UUID Validation] Attempted to use offline ID "${uuid}" in database operation - returning null`)
    return null
  }

  if (!isValidUUID(uuid)) {
    console.warn(`[UUID Validation] Invalid UUID format "${uuid}" - returning null`)
    return null
  }

  return uuid
}

export function logUUIDValidation(operation: string, uuid: string | null, isValid: boolean, reason?: string) {
  const status = isValid ? "✅" : "❌"
  console.log(`[UUID Validation] ${status} ${operation}: "${uuid}" ${reason ? `- ${reason}` : ""}`)
}
