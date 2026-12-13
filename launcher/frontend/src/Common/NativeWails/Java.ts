// Puente de gestión de Java con el backend Go (proveedores, descargas e
// instalaciones). Todo acceso a @wailsjs del dominio vive aquí; el resto de
// la app importa desde @/Common/NativeWails/Index. Sin backend cada llamada
// cae a su respaldo para que los Ajustes sigan abriendo en el navegador.
// Identificadores en inglés; comentarios en español.
import { Events } from '@wailsio/runtime'
import * as JavaBindings from '@wailsjs/internal/App/Services/javaservice'
import type {
  Installation,
  PlatformInfo,
  ProviderInfo,
  Release,
} from '@wailsjs/internal/Game/Java/models'
import { tryNative } from './Calls'

// Tipos del backend que el dominio reexporta sin importar @wailsjs fuera.
export type JavaInstallation = Installation
export type JavaPlatformInfo = PlatformInfo
export type JavaProviderInfo = ProviderInfo
export type JavaRelease = Release

// Eventos del gestor de Java (ver internal/Game/Java/Events.go).
export const JAVA_EVENT_NAMES = ['java_download_progress', 'java_download_state'] as const

// Proveedores de Java disponibles (vacío sin backend).
export async function listJavaProviders(): Promise<JavaProviderInfo[]> {
  const providers = await tryNative<JavaProviderInfo[] | null>(
    () => JavaBindings.ListJavaProviders(),
    null,
  )
  return providers ?? []
}

// Plataforma de descarga (nulo sin backend).
export function getJavaPlatform(): Promise<JavaPlatformInfo | null> {
  return tryNative(() => JavaBindings.JavaPlatform(), null)
}

// Compilaciones de un proveedor para una versión mayor (vacío sin backend).
export async function listJavaReleases(provider: string, major: number): Promise<JavaRelease[]> {
  const releases = await tryNative<JavaRelease[] | null>(
    () => JavaBindings.ListJavaReleases(provider, major),
    null,
  )
  return releases ?? []
}

// Javas ya descargados por el launcher (vacío sin backend).
export async function listInstalledJava(): Promise<JavaInstallation[]> {
  const installed = await tryNative<JavaInstallation[] | null>(
    () => JavaBindings.ListInstalledJava(),
    null,
  )
  return installed ?? []
}

// Arranca una descarga. Devuelve el id del trabajo y el motivo del fallo.
export async function installJava(
  release: JavaRelease,
): Promise<{ id: string; error: string }> {
  try {
    const id = await JavaBindings.InstallJava(release)
    return { id: id ?? '', error: '' }
  } catch (error) {
    return { id: '', error: errorMessage(error) }
  }
}

// Cancela una descarga en curso (false sin backend).
export function cancelJavaInstall(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await JavaBindings.CancelJavaInstall(id)
      return true
    },
    false,
  )
}

// Elimina un Java descargado. Devuelve el motivo del fallo si lo hubo.
export async function removeJavaInstall(id: string): Promise<string> {
  try {
    await JavaBindings.RemoveJavaInstall(id)
    return ''
  } catch (error) {
    return errorMessage(error)
  }
}

// Abre la carpeta del Java descargado (false sin backend).
export function openJavaFolder(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await JavaBindings.OpenJavaFolder(id)
      return true
    },
    false,
  )
}

// Evento ya parseado del gestor de Java.
export interface JavaDownloadEvent {
  type: string
  id: string
  data: Record<string, unknown>
}

// Escucha los eventos de descarga de Java y devuelve cómo dejar de escuchar.
export function onJavaDownloadEvent(callback: (event: JavaDownloadEvent) => void): () => void {
  try {
    const stoppers: (() => void)[] = []
    for (const name of JAVA_EVENT_NAMES) {
      stoppers.push(
        Events.On(name, (event) => {
          const parsed = parseJavaEvent(name, (event as { data?: unknown })?.data)
          if (parsed !== null) {
            callback(parsed)
          }
        }),
      )
    }
    return () => {
      for (const stop of stoppers) {
        try {
          stop()
        } catch {
          // Sin runtime no hay nada que soltar.
        }
      }
    }
  } catch {
    return () => {}
  }
}

// Extrae {type, id, data} de un evento de Wails (el backend envía ese sobre).
function parseJavaEvent(type: string, raw: unknown): JavaDownloadEvent | null {
  const outer = typeof raw === 'string' ? tryParseJson(raw) : toRecord(raw)
  if (outer === null) {
    return null
  }
  const inner = toRecord(outer['data'])
  const data = inner ?? outer
  const id = typeof outer['id'] === 'string' ? (outer['id'] as string) : ''
  return { type, id, data }
}

// Texto JSON → objeto (nulo si no parsea).
function tryParseJson(raw: string): Record<string, unknown> | null {
  try {
    return toRecord(JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

// Desconocido → registro plano (nulo si no es objeto).
function toRecord(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  return null
}

// Mensaje legible de un error del backend.
function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== '') {
    return error.message
  }
  if (typeof error === 'string' && error.trim() !== '') {
    return error
  }
  return 'No se pudo completar la operación con Java.'
}
