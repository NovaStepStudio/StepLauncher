// Puente de cuentas con el backend Go.
// Perfiles de juego + presencia en Discord + cuentas de jugador (offline y
// Yggdrasil genérico: sirve para terceros y para StepLauncher apuntando a su
// worker). El login Yggdrasil avisa por eventos (account_login y compañía):
// ver ACCOUNT_EVENT_NAMES. Todo acceso a @wailsjs del dominio vive aquí: el
// resto de la app importa desde @/Common/NativeWails/Index.
// Identificadores en inglés; comentarios en español.
import { Events } from '@wailsio/runtime'
import * as AccountBindings from '@wailsjs/internal/App/Services/accountservice'
import { callSystemBinding } from './System'
import type {
  AccountCredentials,
  AccountInfo,
  AuthlibLoginReq,
  CreateAccountReq,
} from '@wailsjs/internal/Game/Accounts/models'
import { AccountType } from '@wailsjs/internal/Game/Accounts/models'
import type { Profile as BindingProfile } from '@wailsjs/internal/Game/Profile/models'
import { tryNative } from './Calls'

// Perfil de juego guardado (launcher_profiles.json en el backend).
// Trae todo lo que el menú puede crear y editar: la versión manda al
// lanzar (ver mergeProfileIntoConfig en el backend) y el resto afina el
// lanzamiento (carpeta, java, resolución y pantalla completa).
export interface GameProfile {
  // Nombre del perfil (clave única).
  name: string
  // Versión de Minecraft asociada (puede estar vacía).
  version: string
  // Carpeta de juego propia (vacía = la del launcher).
  gameDir: string
  // Java propio (vacío = el global).
  javaExec: string
  // Argumentos extra de Java (se suman a los globales).
  javaArgs: string
  // Resolución propia (0 = la global).
  resWidth: number
  // Resolución propia (0 = la global).
  resHeight: number
  // Pantalla completa (el perfil siempre la decide al lanzar).
  fullscreen: boolean
  // Modloader asociado (vacío = vainilla).
  modLoader: string
  // Versión del modloader (vacía = sin fijar).
  modLoaderVersion: string
  // Último uso (texto libre del backend, vacío si nunca).
  lastUsed: string
  // Icono del perfil (vacío = por defecto).
  icon: string
}

// Borrador del formulario (lo que el menú pide para crear o editar).
export interface ProfileDraft {
  // Nombre del perfil (clave única, sin espacios al borde).
  name: string
  // Versión de Minecraft a jugar.
  version: string
  // Carpeta de juego propia (vacía = la del launcher).
  gameDir: string
  // Java propio (vacío = el global).
  javaExec: string
  // Argumentos extra de Java.
  javaArgs: string
  // Resolución propia (0 = la global).
  resWidth: number
  // Resolución propia (0 = la global).
  resHeight: number
  // Pantalla completa.
  fullscreen: boolean
  // Modloader guardado (el menú no lo elige: se conserva al editar).
  modLoader: string
  // Versión del modloader guardada (se conserva al editar).
  modLoaderVersion: string
  // Icono del perfil (vacío = por defecto).
  icon: string
}

// Fila cruda del binding (nulos del backend incluidos).
interface RawProfile {
  name?: string | null
  version?: string | null
  lastVersionId?: string | null
  gameDir?: string | null
  javaExec?: string | null
  javaArgs?: string | null
  resWidth?: number | null
  resHeight?: number | null
  fullscreen?: boolean | null
  modLoader?: string | null
  modLoaderVersion?: string | null
  lastUsed?: string | null
  icon?: string | null
}

// Texto saneado (nulo o ausente = vacío).
function cleanText(value: string | null | undefined): string {
  return typeof value === 'string' ? value : ''
}

// Número saneado (solo enteros positivos, lo demás = 0 = global).
function cleanResolution(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0
}

// Fila del backend → perfil visible (sin nulos).
function toGameProfile(raw: RawProfile): GameProfile {
  const version = cleanText(raw.version) !== '' ? cleanText(raw.version) : cleanText(raw.lastVersionId)
  return {
    name: cleanText(raw.name),
    version,
    gameDir: cleanText(raw.gameDir),
    javaExec: cleanText(raw.javaExec),
    javaArgs: cleanText(raw.javaArgs),
    resWidth: cleanResolution(raw.resWidth),
    resHeight: cleanResolution(raw.resHeight),
    fullscreen: raw.fullscreen === true,
    modLoader: cleanText(raw.modLoader),
    modLoaderVersion: cleanText(raw.modLoaderVersion),
    lastUsed: cleanText(raw.lastUsed),
    icon: cleanText(raw.icon),
  }
}

// Borrador del menú → fila del binding (el backend pone createdAt solo).
function toBindingProfile(draft: ProfileDraft): BindingProfile {
  return {
    name: draft.name,
    version: draft.version,
    gameDir: draft.gameDir,
    javaExec: draft.javaExec,
    javaArgs: draft.javaArgs,
    resWidth: draft.resWidth,
    resHeight: draft.resHeight,
    fullscreen: draft.fullscreen,
    modLoader: draft.modLoader,
    modLoaderVersion: draft.modLoaderVersion,
    icon: draft.icon,
    createdAt: '',
  }
}

// Estado en Discord guardado (true sin backend).
export function GetRichPresenceConfig(): Promise<boolean> {
  return tryNative(() => AccountBindings.GetRichPresenceConfig(), true)
}
// Cuenta de jugador elegida (vacío = ninguna o sin backend).
export function getSelectedAccount(): Promise<string> {
  return tryNative(() => AccountBindings.GetSelectedAccount(), '')
}
// Credenciales de una cuenta (nulo sin backend o si falla).
export function resolveAccountCredentials(id: string): Promise<AccountCredentials | null> {
  return tryNative(() => AccountBindings.ResolveAccountCredentials(id), null)
}
export function SetRichPresenceEnabled(value: boolean): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.SetRichPresenceEnabled(value)
      return true
    },
    false,
  )
}

// Sección visible de la interfaz para la presencia de Discord (el backend
// traduce la clave al texto; el frontend no manda textos visibles).
export type RichPresenceSection =
  | 'menu'
  | 'instances'
  | 'versions'
  | 'downloads'
  | 'accounts'
  | 'news'
  | 'settings'
  | 'screenshots'
  | 'mods'

// Avisa al backend de la sección abierta y del elemento que haya dentro
// (target: el título de una noticia, el nombre de una instancia; vacío si la
// sección no tiene uno). Con una partida en marcha el backend conserva el
// estado del juego. False sin backend.
export function setRichPresenceSection(section: RichPresenceSection, target = ''): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.SetRichPresenceState(section, target.trim())
      return true
    },
    false,
  )
}

// Perfiles creados de antemano (vacío sin backend).
export async function listGameProfiles(): Promise<GameProfile[]> {
  const raw = await tryNative<Record<string, RawProfile | null | undefined> | null>(
    () => AccountBindings.ListProfiles(),
    null,
  )
  if (raw === null) {
    return []
  }
  return Object.values(raw)
    .filter(
      (entry): entry is RawProfile => entry !== null && entry !== undefined && typeof entry === 'object',
    )
    .map(toGameProfile)
    .filter((entry) => entry.name !== '')
    .sort((left, right) => left.name.localeCompare(right.name, 'es'))
}

// Nombre del perfil elegido (vacío = ninguno o sin backend).
export function getSelectedGameProfile(): Promise<string> {
  return tryNative(() => AccountBindings.GetSelectedProfile(), '')
}

// Elige el perfil activo (false sin backend).
export function setSelectedGameProfile(name: string): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.SetSelectedProfile(name)
      return true
    },
    false,
  )
}

// Versión elegida para jugar (vacía = ninguna o sin backend).
export function getSelectedGameVersion(): Promise<string> {
  return tryNative(() => AccountBindings.GetSelectedVersion(), '')
}

// Guarda la versión elegida para jugar (false sin backend).
export function setSelectedGameVersion(version: string): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.SetSelectedVersion(version)
      return true
    },
    false,
  )
}

// Crea un perfil (nulo = creado; texto = motivo del error).
export function createGameProfile(draft: ProfileDraft): Promise<string | null> {
  return tryNative(async () => {
    try {
      await AccountBindings.CreateProfile(toBindingProfile(draft))
      return null
    } catch (error) {
      if (error instanceof Error && error.message.trim() !== '') {
        return error.message
      }
      return 'No se pudo crear el perfil.'
    }
  }, 'Sin comunicación con el launcher.')
}

// Guarda los cambios de un perfil (nulo = guardado; texto = motivo del error).
export function updateGameProfile(name: string, draft: ProfileDraft): Promise<string | null> {
  return tryNative(async () => {
    try {
      await AccountBindings.UpdateProfile(name, toBindingProfile(draft))
      return null
    } catch (error) {
      if (error instanceof Error && error.message.trim() !== '') {
        return error.message
      }
      return 'No se pudo guardar el perfil.'
    }
  }, 'Sin comunicación con el launcher.')
}

// Borra un perfil (false sin backend).
export function deleteGameProfile(name: string): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.DeleteProfile(name)
      return true
    },
    false,
  )
}

// Lee un icono personalizado (ruta absoluta del disco) como data URL para
// <img>. Nulo = sin backend o ilegible.
export function readProfileIconFile(absPath: string): Promise<string | null> {
  const clean = absPath.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  return tryNative(async () => {
    const payload = await callSystemBinding<string>('ReadAbsoluteFile', clean)
    if (payload === null || payload === '') {
      return null
    }
    if (payload.startsWith('data:')) {
      return payload
    }
    const ext = clean.split('.').pop()?.toLowerCase() ?? 'png'
    const mime =
      ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : ext === 'gif'
            ? 'image/gif'
            : ext === 'bmp'
              ? 'image/bmp'
              : 'image/jpeg'
    return `data:${mime};base64,${payload}`
  }, null)
}

// Caché de sesión de iconos personalizados (ruta → data URL).
const profileIconCache = new Map<string, string>()

// Data URL cacheada de un icono personalizado (nulo si falla).
export function loadProfileIconUrl(absPath: string): Promise<string | null> {
  const clean = absPath.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  const cached = profileIconCache.get(clean)
  if (cached !== undefined) {
    return Promise.resolve(cached)
  }
  return readProfileIconFile(clean).then((url) => {
    if (url !== null) {
      profileIconCache.set(clean, url)
    }
    return url
  })
}

// Cuenta de jugador visible (sin token: lo sensible nunca sale del backend).
export interface PlayerAccount {
  // Identificador (clave única, p. ej. "acc-...").
  id: string
  // Nombre visible.
  name: string
  // Clase: offline o authlib (Yggdrasil, propio o de terceros).
  type: string
  // Nombre de jugador de Minecraft.
  username: string
  // UUID del perfil.
  uuid: string
  // Servidor Yggdrasil (vacío en offline).
  authServerUrl: string
  // Nombre del servidor (el que anuncia su meta, vacío si no dice).
  serverName: string
  // Tiene sesión guardada.
  hasToken: boolean
  // La sesión sigue válida.
  sessionValid: boolean
  // Creación y último uso (texto del backend, pueden venir vacíos).
  createdAt: string
  lastUsed: string
  // Propiedades personalizadas (favorito, fijado, etc.).
  custom: Record<string, string>
}

// Fila del backend → cuenta visible (sin nulos).
function toPlayerAccount(raw: AccountInfo): PlayerAccount {
  return {
    id: raw.id ?? '',
    name: cleanText(raw.name),
    type: typeof raw.type === 'string' ? raw.type : '',
    username: cleanText(raw.username),
    uuid: cleanText(raw.uuid),
    authServerUrl: cleanText(raw.authServerUrl),
    serverName: cleanText(raw.serverName),
    hasToken: raw.hasToken === true,
    sessionValid: raw.sessionValid === true,
    createdAt: cleanText(raw.createdAt),
    lastUsed: cleanText(raw.lastUsed),
    custom: (raw.customProperties && typeof raw.customProperties === 'object' ? raw.customProperties : {}) as Record<string, string>,
  }
}

// Guarda un par clave/valor en las propiedades personalizadas de una cuenta.
// Sin backend devuelve false.
export async function setAccountCustomProperty(
  id: string,
  key: string,
  value: string,
): Promise<boolean> {
  const mod = AccountBindings as unknown as Record<string, unknown>
  const fn = mod['SetAccountCustomProperty']
  if (typeof fn !== 'function') return false
  try {
    await (fn as (id: string, key: string, value: string) => Promise<void>)(id, key, value)
    return true
  } catch {
    return false
  }
}

// Cuentas guardadas (vacío sin backend).
export function listAccounts(): Promise<PlayerAccount[]> {
  return tryNative(async () => {
    const raw = await AccountBindings.ListAccounts()
    if (raw === null) {
      return []
    }
    return raw
      .filter((entry) => entry !== null && entry !== undefined)
      .map(toPlayerAccount)
      .filter((entry) => entry.id !== '')
  }, [])
}

// Elige la cuenta activa (false sin backend).
export function selectAccount(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.SetSelectedAccount(id)
      return true
    },
    false,
  )
}

// Crea una cuenta offline (nulo sin backend o si el nombre no vale).
export function createOfflineAccount(username: string): Promise<PlayerAccount | null> {
  const clean = username.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  return tryNative(async () => {
    const req: CreateAccountReq = { type: AccountType.TypeOffline, username: clean }
    const created = await AccountBindings.CreateAccount(req)
    return created === null ? null : toPlayerAccount(created)
  }, null)
}

// Borra una cuenta (false sin backend).
export function deleteAccount(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.DeleteAccount(id)
      return true
    },
    false,
  )
}

// Renombra una cuenta (nulo sin backend o si no valida). El tipo nunca
// cambia; en offline el jugador nuevo recalcula su UUID en el backend.
export function updateAccount(
  id: string,
  type: string,
  name: string,
  username: string,
): Promise<PlayerAccount | null> {
  if (name.trim() === '' || username.trim() === '') {
    return Promise.resolve(null)
  }
  return tryNative(async () => {
    const req: CreateAccountReq = { type: type as AccountType, name: name.trim(), username: username.trim() }
    const updated = await AccountBindings.UpdateAccount(id, req)
    return updated === null ? null : toPlayerAccount(updated)
  }, null)
}

// Arranca un login Yggdrasil (terceros o StepLauncher según la URL): el
// resultado llega por el evento account_login. False = sin backend.
export function startAuthlibLogin(req: AuthlibLoginReq): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.LoginAuthlib(req)
      return true
    },
    false,
  )
}

// Cancela el login en curso (sin backend no hace nada).
export function cancelAuthlibLogin(): Promise<void> {
  return tryNative(
    async () => {
      await AccountBindings.CancelAuthlibLogin()
    },
    undefined,
  )
}

// Renueva la sesión de una cuenta (el resultado llega por account_refresh).
export function refreshAccountSession(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.RefreshAccount(id)
      return true
    },
    false,
  )
}

// Pide el avatar de una cuenta (llega por account_assets, con caché en disco).
export function requestAccountAssets(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await AccountBindings.GetAccountAssets(id)
      return true
    },
    false,
  )
}

// Eventos de cuentas que emite el backend (ver
// internal/Game/Accounts/Manager.go): account_login con {ok, error?,
// account?, updated?} y account_refresh/account_assets con {id, ok, ...}.
const ACCOUNT_EVENT_NAMES = [
  'account_login',
  'account_refresh',
  'account_refresh_all',
  'account_assets',
] as const

// Evento ya parseado del backend (cuentas).
export interface BackendAccountEvent {
  type: string
  id: string
  data: Record<string, unknown>
}

// Texto JSON → objeto (nulo si no parsea).
function tryParseAccountJson(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}

// Escucha los eventos de cuentas del backend y devuelve cómo dejar de
// escuchar. Sin runtime no hace nada.
export function onAccountEvent(callback: (event: BackendAccountEvent) => void): () => void {
  try {
    const stoppers: (() => void)[] = []
    for (const name of ACCOUNT_EVENT_NAMES) {
      stoppers.push(
        Events.On(name, (event) => {
          const raw = (event as { data?: unknown })?.data
          const data = typeof raw === 'string' ? tryParseAccountJson(raw) : null
          if (data === null) {
            return
          }
          const id = typeof data['id'] === 'string' ? (data['id'] as string) : ''
          callback({ type: name, id, data })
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
