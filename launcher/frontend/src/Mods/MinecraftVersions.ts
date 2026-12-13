// Catálogo de versiones de Minecraft para el filtro del navegador de mods.
// La fuente es el manifiesto oficial de Mojang: el backend lo cachea (la misma
// copia que usa Descargas) y, en el navegador de desarrollo (sin backend), se
// pide directamente porque la API pública permite CORS.
import { fetchMinecraftVersionList } from '@/Common/NativeWails/Index'

const MOJANG_MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const MANIFEST_TIMEOUT_MS = 15000

// Versión de Minecraft que se puede filtrar.
export interface MinecraftVersion {
  id: string
  // Tipo del manifiesto: release, snapshot, old_beta u old_alpha.
  type: string
}

// Respaldo mínimo si no hay ni backend ni red.
const FALLBACK_VERSIONS: MinecraftVersion[] = [
  { id: '1.21.5', type: 'release' },
  { id: '1.21.4', type: 'release' },
  { id: '1.21.1', type: 'release' },
  { id: '1.20.4', type: 'release' },
  { id: '1.20.1', type: 'release' },
  { id: '1.19.4', type: 'release' },
  { id: '1.16.5', type: 'release' },
  { id: '1.12.2', type: 'release' },
  { id: '1.8.9', type: 'release' },
]

// Caché de sesión: el manifiesto se pide una sola vez por ejecución.
let cached: MinecraftVersion[] | null = null

// Pide el manifiesto directamente (solo hace falta sin backend).
async function fetchManifestDirect(): Promise<MinecraftVersion[]> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), MANIFEST_TIMEOUT_MS)
  try {
    const response = await fetch(MOJANG_MANIFEST_URL, { signal: controller.signal })
    if (!response.ok) return []
    const data = (await response.json()) as { versions?: unknown }
    return normalize(data.versions)
  } catch {
    return []
  } finally {
    window.clearTimeout(timer)
  }
}

// Normaliza la lista del manifiesto (id + tipo, sin duplicados).
function normalize(value: unknown): MinecraftVersion[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const versions: MinecraftVersion[] = []
  for (const entry of value) {
    if (entry === null || typeof entry !== 'object') continue
    const record = entry as { id?: unknown; type?: unknown }
    const id = typeof record.id === 'string' ? record.id.trim() : ''
    if (id === '' || seen.has(id)) continue
    seen.add(id)
    versions.push({ id, type: typeof record.type === 'string' ? record.type : 'release' })
  }
  return versions
}

// Devuelve el catálogo completo, de la versión más nueva a la más vieja.
export async function loadMinecraftVersions(): Promise<MinecraftVersion[]> {
  if (cached !== null) return cached

  const fromBackend = await fetchMinecraftVersionList().catch(() => [])
  const versions = fromBackend.length > 0 ? fromBackend : await fetchManifestDirect()
  cached = versions.length > 0 ? versions : FALLBACK_VERSIONS
  return cached
}
