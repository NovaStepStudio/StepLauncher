// Dashboard in-app de la cuenta oficial de StepLauncher.
// Muestra y edita lo expuesto por el servicio de cuentas (profile/settings,
// edición de usuario y perfil público) usando el token de sesión guardado.
// Solo es válido para cuentas oficiales; los componentes padre lo garantizan.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import { SkinViewer } from 'skinview3d'
import UserIcon from '@animated-color-icons/lucide-vue/User.vue'
import SettingsIcon from '@animated-color-icons/lucide-vue/Settings2.vue'
import PaletteIcon from '@animated-color-icons/lucide-vue/Palette.vue'
import { notify } from '@/Common/Components/Ui/Index'
import {
  deleteAccount,
  refreshAccountSession,
  resolveAccountCredentials,
} from '@/Common/NativeWails/Index'
import { useAccountStore } from '../../Store'
import { formatAccountDate, type PlayerAccount } from '../../Types'

// Resultado de GET /profile/settings.
interface AccountSettings {
  username: string
  publicProfile: boolean
  online: boolean
  lastHealthAt: string | null
}

// Sección visible del dashboard.
type DashboardSection = 'general' | 'config' | 'cosmetics'

// Fila del menú lateral del dashboard.
interface DashboardSectionItem {
  id: DashboardSection
  label: string
  Icon: Component
}

// Secciones del panel (el orden del menú lateral).
const SECTIONS: DashboardSectionItem[] = [
  { id: 'general', label: 'General', Icon: UserIcon },
  { id: 'config', label: 'Configuración', Icon: SettingsIcon },
  { id: 'cosmetics', label: 'Cosméticos', Icon: PaletteIcon },
]

// Props del dashboard.
export interface AccountDashboardProps {
  account: PlayerAccount
}

// Normaliza la URL base del servicio (con barra final).
function baseUrl(raw: string): string {
  const clean = raw.trim()
  if (clean === '') {
    return ''
  }
  return clean.endsWith('/') ? clean : `${clean}/`
}

// True si una skin (o su metadata) anuncia brazos tipo slim (Alex). Acepta
// cualquier parámetro "slim", "model", "arms" o variantes anidadas que el
// backend o el perfil firmado pueda devolver.
function esSkinSlim(skin: unknown): boolean {
  if (skin === null || typeof skin !== 'object') {
    if (typeof skin === 'boolean') return skin === true
    return typeof skin === 'string' && skin.toLowerCase().includes('slim')
  }
  const record = skin as Record<string, unknown>
  const directValues: unknown[] = [record.slim, record.isSlim, record.model, record.arms, record.variant, record.type]
  for (const value of directValues) {
    if (value === true) return true
    if (typeof value === 'string' && value.toLowerCase().includes('slim')) return true
  }
  const metadata = record.metadata
  if (metadata !== null && typeof metadata === 'object') {
    const meta = metadata as Record<string, unknown>
    const metaValues: unknown[] = [meta.slim, meta.isSlim, meta.model, meta.arms, meta.variant, meta.type]
    for (const value of metaValues) {
      if (value === true) return true
      if (typeof value === 'string' && value.toLowerCase().includes('slim')) return true
    }
  }
  return false
}

// Crea el cableado del dashboard.
export function useAccountDashboard(props: AccountDashboardProps, emitClose: () => void) {
  const { refreshAccounts, avatarFor } = useAccountStore()

  // Sección visible del dashboard.
  const section = ref<DashboardSection>('general')
  // Filas del menú lateral (icono + etiqueta).
  const sections = SECTIONS

  // Cuenta abierta.
  const account = computed<PlayerAccount>(() => props.account)

  // Datos del servicio.
  const settings = ref<AccountSettings | null>(null)
  const loading = ref<boolean>(true)
  const error = ref<string>('')
  const busy = ref<boolean>(false)

  // Edición del nombre de jugador.
  const newUsername = ref<string>('')
  const usernameError = ref<string>('')

  // Armado del borrado (dos toques).
  const armedDelete = ref<boolean>(false)

  // Cosméticos (skin/capa) como object URLs.
  const skinUrl = ref<string>('')
  const capeUrl = ref<string>('')
  // Modelo de brazos de la skin (classic/Steve por defecto, slim/Alex).
  // Se sincroniza con la metadata del perfil y se puede cambiar para la
  // próxima subida de una skin.
  const skinModel = ref<'classic' | 'slim'>('classic')
  const cosmeticsLoading = ref<boolean>(false)
  // Edición en línea del nombre del jugador en la cabecera.
  const editingName = ref<boolean>(false)
  const cosmeticsError = ref<string>('')

  const serverUrl = computed<string>(() => baseUrl(account.value.authServerUrl))

  // Avatar ya resuelto por la tienda (vacío = todavía sin imagen).
  const avatarUrl = computed<string>(() => avatarFor(account.value.id))

  // Inicial del jugador (respaldo del avatar).
  const initial = computed<string>(() =>
    (settings.value?.username || account.value.username || '?').charAt(0).toUpperCase(),
  )

  // Estado visible de la cuenta.
  const statusLabel = computed<string>(() => (settings.value?.online === true ? 'En línea' : 'Desconectado'))

  // Fechas legibles (nunca se enseña el ISO crudo del servicio).
  const lastActivity = computed<string>(() => formatAccountDate(settings.value?.lastHealthAt ?? ''))
  const createdAt = computed<string>(() => formatAccountDate(account.value.createdAt))

  // Token de sesión local (nunca sale a disco).
  async function getSessionToken(): Promise<string> {
    const creds = await resolveAccountCredentials(account.value.id)
    const raw = typeof creds?.accessToken === 'string' ? creds.accessToken : ''
    return raw.replace(/-/g, '').trim()
  }

  // Mapea error del servicio a texto visible.
  function errorMessage(resp: Response, data: unknown): string {
    if (typeof data === 'object' && data !== null) {
      const msg = (data as { errorMessage?: unknown }).errorMessage
      if (typeof msg === 'string' && msg.trim() !== '') {
        return msg
      }
    }
    if (resp.status === 401) {
      return 'La sesión expiró. Renueva la sesión e inténtalo de nuevo.'
    }
    return 'No se pudo completar la acción.'
  }

  // Avisa al servicio que la cuenta está activa (health).
  async function sendHealth(): Promise<void> {
    const token = await getSessionToken()
    const base = serverUrl.value
    if (token === '' || base === '') {
      return
    }
    try {
      await fetch(`${base}health/`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
    } catch {
      // No bloquea el dashboard si falla.
    }
  }

  // Carga el perfil y los ajustes de la cuenta.
  async function load(): Promise<void> {
    loading.value = true
    error.value = ''
    const token = await getSessionToken()
    if (token === '') {
      loading.value = false
      error.value = 'La cuenta no tiene sesión disponible.'
      return
    }
    const base = serverUrl.value
    if (base === '') {
      loading.value = false
      error.value = 'Servidor no disponible.'
      return
    }
    try {
      const resp = await fetch(`${base}profile/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      let data: unknown = null
      try {
        data = await resp.json()
      } catch {
        data = null
      }
      if (!resp.ok) {
        error.value = errorMessage(resp, data)
        loading.value = false
        return
      }
      const row = data as Partial<AccountSettings>
      settings.value = {
        username: typeof row.username === 'string' ? row.username : account.value.username,
        publicProfile: row.publicProfile === true,
        online: row.online === true,
        lastHealthAt: typeof row.lastHealthAt === 'string' ? row.lastHealthAt : null,
      }
      newUsername.value = settings.value.username
      void loadCosmetics()
    } catch {
      error.value = 'No se pudo contactar con el servicio.'
    } finally {
      loading.value = false
    }
  }

  // Carga skin y capa desde el perfil firmado del servicio (no download).
  async function loadCosmetics(): Promise<void> {
    cosmeticsLoading.value = true
    cosmeticsError.value = ''
    if (skinUrl.value !== '') URL.revokeObjectURL(skinUrl.value)
    if (capeUrl.value !== '') URL.revokeObjectURL(capeUrl.value)
    skinUrl.value = ''
    capeUrl.value = ''
    const base = serverUrl.value
    if (base === '' || account.value.uuid === '') {
      cosmeticsLoading.value = false
      cosmeticsError.value = 'No se pudieron cargar los cosméticos.'
      return
    }
    try {
      const resp = await fetch(
        `${base}sessionserver/session/minecraft/profile/${account.value.uuid}?unsigned=true`,
      )
      if (!resp.ok) {
        cosmeticsError.value = 'No se pudieron cargar los cosméticos.'
        return
      }
      const profile = (await resp.json()) as {
        properties?: Array<{ name?: string; value?: string }>
      }
      const texProp = Array.isArray(profile.properties)
        ? profile.properties.find((p) => p?.name === 'textures')
        : undefined
      if (typeof texProp?.value !== 'string') {
        cosmeticsError.value = 'No hay skin ni capa equipadas.'
        return
      }
      const decoded = JSON.parse(atob(texProp.value)) as {
        textures?: {
          SKIN?: { url?: string; metadata?: Record<string, unknown>; model?: unknown; slim?: unknown; arms?: unknown }
          CAPE?: { url?: string }
        }
      }
      if (typeof decoded.textures?.SKIN?.url === 'string') {
        skinUrl.value = decoded.textures.SKIN.url
        skinModel.value =
          esSkinSlim(decoded.textures?.SKIN) ? 'slim' : 'classic'
      }
      if (typeof decoded.textures?.CAPE?.url === 'string') {
        capeUrl.value = decoded.textures.CAPE.url
      }
      if (skinUrl.value === '' && capeUrl.value === '') {
        cosmeticsError.value = 'No hay skin ni capa equipadas.'
      }
    } catch {
      cosmeticsError.value = 'No se pudo contactar con el servicio.'
    } finally {
      cosmeticsLoading.value = false
    }
  }
  async function saveUsername(): Promise<void> {
    const name = newUsername.value.trim()
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) {
      usernameError.value = 'Solo letras, números y guion bajo (3–16).'
      return
    }
    if (settings.value !== null && name === settings.value.username) {
      return
    }
    usernameError.value = ''
    busy.value = true
    const token = await getSessionToken()
    try {
      const base = serverUrl.value
      const resp = await fetch(`${base}edit/username`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username: name }),
      })
      let data: unknown = null
      try {
        data = await resp.json()
      } catch {
        data = null
      }
      if (!resp.ok) {
        notify({ type: 'danger', title: 'Error', message: errorMessage(resp, data) })
        busy.value = false
        return
      }
      notify({ type: 'success', title: 'Guardado', message: 'Nombre de jugador actualizado.' })
      await load()
      await refreshAccounts()
    } catch {
      notify({ type: 'danger', title: 'Error', message: 'No se pudo contactar con el servicio.' })
    } finally {
      busy.value = false
    }
  }

  // Cambia el perfil público.
  async function setPublicProfile(value: boolean): Promise<void> {
    busy.value = true
    const token = await getSessionToken()
    try {
      const base = serverUrl.value
      const resp = await fetch(`${base}profile/settings`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ publicProfile: value }),
      })
      if (!resp.ok) {
        notify({ type: 'danger', title: 'Error', message: 'No se pudo actualizar el perfil.' })
        return
      }
      await load()
    } catch {
      notify({ type: 'danger', title: 'Error', message: 'No se pudo contactar con el servicio.' })
    } finally {
      busy.value = false
    }
  }

  // Renueva la sesión (backend emite account_refresh).
  async function renew(): Promise<void> {
    busy.value = true
    await refreshAccountSession(account.value.id)
    void sendHealth()
    await load()
    busy.value = false
    notify({ type: 'info', title: 'Sesión', message: 'Renovación solicitada.' })
  }

  // Borra la cuenta: primer toque arma, segundo confirma.
  async function remove(): Promise<void> {
    if (!armedDelete.value) {
      armedDelete.value = true
      return
    }
    armedDelete.value = false
    busy.value = true
    const token = await getSessionToken()
    try {
      const base = serverUrl.value
      const resp = await fetch(`${base}delete`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ confirm: true }),
      })
      if (!resp.ok) {
        notify({ type: 'danger', title: 'Error', message: 'No se pudo borrar la cuenta en el servicio.' })
        busy.value = false
        return
      }
      await deleteAccount(account.value.id)
      await refreshAccounts()
      emitClose()
      notify({ type: 'success', title: 'Borrada', message: 'La cuenta se eliminó.' })
    } catch {
      notify({ type: 'danger', title: 'Error', message: 'No se pudo contactar con el servicio.' })
    } finally {
      busy.value = false
    }
  }

  // Renombrado en línea del jugador: abre, confirma o cancela sin saltar de vista.
  function beginRename(): void {
    newUsername.value = settings.value?.username || account.value.username
    usernameError.value = ''
    editingName.value = true
  }

  function cancelRename(): void {
    editingName.value = false
    usernameError.value = ''
    newUsername.value = settings.value?.username || account.value.username
  }

  async function submitRename(): Promise<void> {
    await saveUsername()
    if (usernameError.value === '') {
      editingName.value = false
    }
  }

  // Carga inicial.
  onMounted(() => {
    // Primero marcamos la cuenta como activa (health) y después leemos sus
    // ajustes, para que el estado "En línea" no se quede desactualizado.
    void sendHealth().then(() => void load())
  })

  // Al volver a una sección, se cargan sus datos específicos.
  watch(section, (value) => {
    if (value === 'cosmetics') {
      void nextTick(() => {
        void loadCosmetics()
      })
    }
  })

  // Sube una skin o capa (PNG) al servicio.
  async function uploadCosmetic(kind: 'skin' | 'cape', file: File): Promise<void> {
    const token = await getSessionToken()
    const base = serverUrl.value
    if (token === '' || base === '') return
    const form = new FormData()
    form.append('file', file)
    if (kind === 'skin') {
      form.append('model', skinModel.value)
    }
    try {
      const resp = await fetch(`${base}upload/${kind}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      })
      if (!resp.ok) {
        let msg = 'No se pudo subir el archivo.'
        try {
          const data = (await resp.json()) as { errorMessage?: unknown }
          if (typeof data.errorMessage === 'string') msg = data.errorMessage
        } catch { /* ignore */ }
        notify({ type: 'danger', title: 'Error', message: msg })
        return
      }
      notify({ type: 'success', title: 'Subido', message: kind === 'skin' ? 'Skin subida.' : 'Capa subida.' })
      if (kind === 'skin') {
        await refreshAccountSession(account.value.id)
      }
      void loadCosmetics()
    } catch {
      notify({ type: 'danger', title: 'Error', message: 'No se pudo contactar con el servicio.' })
    }
  }

  // Vista previa 3D de la skin + selección de archivos locales.
  const skinCanvas = ref<HTMLCanvasElement | null>(null)
  const skinFile = ref<HTMLInputElement | null>(null)
  const capeFile = ref<HTMLInputElement | null>(null)
  let skinViewer: SkinViewer | null = null

  // Engancha el canvas del visor (el template lo hace con :ref).
  function setSkinCanvas(element: unknown): void {
    skinCanvas.value = element instanceof HTMLCanvasElement ? element : null
  }

  // Engancha el selector de skin.
  function setSkinFile(element: unknown): void {
    skinFile.value = element instanceof HTMLInputElement ? element : null
  }

  // Engancha el selector de capa.
  function setCapeFile(element: unknown): void {
    capeFile.value = element instanceof HTMLInputElement ? element : null
  }

  // Abre el selector de skin.
  function pickSkin(): void {
    skinFile.value?.click()
  }

  // Abre el selector de capa.
  function pickCape(): void {
    capeFile.value?.click()
  }

  // Sube la skin elegida y limpia el input (permite repetir el mismo archivo).
  async function onSkinChange(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement | null
    const file = target?.files?.[0]
    if (file) {
      await uploadCosmetic('skin', file)
    }
    if (target) target.value = ''
  }

  // Sube la capa elegida y limpia el input.
  async function onCapeChange(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement | null
    const file = target?.files?.[0]
    if (file) {
      await uploadCosmetic('cape', file)
    }
    if (target) target.value = ''
  }

  // Sincroniza el visor con la skin y la capa cargadas.
  async function syncSkinViewer(): Promise<void> {
    if (!skinCanvas.value) return
    if (skinUrl.value === '') {
      skinViewer?.dispose()
      skinViewer = null
      return
    }
    if (!skinViewer) {
      skinViewer = new SkinViewer({
        canvas: skinCanvas.value,
        width: 220,
        height: 320,
      })
    }
    try {
      await skinViewer.loadSkin(skinUrl.value, {
        model: skinModel.value === 'slim' ? 'slim' : 'default',
      })
    } catch { /* ignore */ }
    if (capeUrl.value !== '') {
      try {
        await skinViewer.loadCape(capeUrl.value)
        skinViewer.autoRotate = false
      } catch { /* ignore */ }
    } else {
      skinViewer.autoRotate = false
    }
  }

  watch([skinCanvas, skinUrl, capeUrl, skinModel], () => {
    void nextTick(() => {
      void syncSkinViewer()
    })
  }, { immediate: true })

  onBeforeUnmount(() => {
    skinViewer?.dispose()
    skinViewer = null
  })

  return {
    account,
    settings,
    loading,
    error,
    busy,
    armedDelete,
    section,
    sections,
    avatarUrl,
    initial,
    statusLabel,
    lastActivity,
    createdAt,
    skinUrl,
    skinModel,
    capeUrl,
    cosmeticsLoading,
    cosmeticsError,
    newUsername,
    usernameError,
    editingName,
    beginRename,
    cancelRename,
    submitRename,
    serverUrl,
    setSkinCanvas,
    setSkinFile,
    setCapeFile,
    pickSkin,
    pickCape,
    onSkinChange,
    onCapeChange,
    load,
    loadCosmetics,
    syncSkinViewer,
    uploadCosmetic,
    saveUsername,
    setPublicProfile,
    renew,
    remove,
  }
}
