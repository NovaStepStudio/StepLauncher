// Lógica del panel de cuentas (lista, alta y selección).
// La lista y la elegida viven en la tienda compartida (Store.ts): la tarjeta
// del menú enseña lo mismo en vivo. Los avatares se piden al backend una vez
// por apertura (llegan por account_assets con caché en disco) y las sesiones
// se renuevan a mano (account_refresh). El login lo lleva el formulario con
// sus propios eventos. Los textos van en la plantilla.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { SkinViewer } from 'skinview3d'
import * as AccountBindings from '@wailsjs/internal/App/Services/accountservice'
import { notify } from '@/Common/Components/Ui/Index'
import { useEscape } from '@/Common/Composables/Escape'
import {
  deleteAccount,
  onAccountEvent,
  refreshAccountSession,
  setAccountCustomProperty,
  updateAccount,
  type BackendAccountEvent,
} from '@/Common/NativeWails/Index'
import { useAccountStore } from './Store'
import {
  accountServerLabel,
  accountSessionLabel,
  accountTypeLabel,
  isOfficialAuthServer,
  maskContact,
  privateContactOf,
  type AccountKind,
  type AccountsView,
  type PlayerAccount,
} from './Types'

// True si una skin (o su metadata) anuncia brazos tipo slim (Alex). Acepta
// cualquier parámetro "slim", "model", "arms" o variantes anidadas.
function esSkinSlim(skin: unknown): boolean {
  if (skin === null || typeof skin !== 'object') {
    if (typeof skin === 'boolean') return skin === true
    return typeof skin === 'string' && skin.toLowerCase().includes('slim')
  }
  const record = skin as Record<string, unknown>
  // Respuesta del backend: model/slim/arms a nivel raíz.
  const directValues: unknown[] = [record.slim, record.isSlim, record.model, record.arms, record.variant, record.type]
  for (const value of directValues) {
    if (value === true) return true
    if (typeof value === 'string' && value.toLowerCase().includes('slim')) return true
  }
  // Texturas de Mojang/Yggdrasil: metadata anidada.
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

// Crea el estado del panel. Recibe el cierre ya cableado desde el .vue.
export function useAccountsPanel(emitClose: () => void) {
  const { accounts, selection, refreshAccounts, chooseAccount, avatarFor, requestAvatars } =
    useAccountStore()

  // Vista visible (lista, alta o dashboard).
  const view = ref<AccountsView>('list')
  // Cuenta abierta en el dashboard (solo oficial).
  const dashboardAccount = ref<PlayerAccount | null>(null)
  // Alta elegida en las tarjetas.
  const formKind = ref<AccountKind>('offline')
  // Buscador (nombre o jugador).
  const query = ref<string>('')
  // Carga inicial en curso.
  const loading = ref<boolean>(true)
  // Error de carga (vacío = sin error).
  const loadError = ref<string>('')
  // Borrado armado (pide confirmación antes de borrar de verdad).
  const confirmDeleteId = ref<string>('')
  // Sesiones renovándose.
  const renewingIds = ref<Set<string>>(new Set())
  // Contactos revelados a mano (el email se enseña tapado por defecto).
  const revealedContacts = ref<Set<string>>(new Set())
  // Edición en curso (nulo = ninguna fila editándose).
  const editingId = ref<string | null>(null)
  const editName = ref<string>('')
  const editUsername = ref<string>('')
  // Error del editor (vacío = sin error).
  const editError = ref<string>('')
  // Guardando la edición.
  const savingEdit = ref<boolean>(false)

  // Estado del visor 3D que se enseña al pasar el ratón por una cuenta en línea:
  // así no se crea un visor por fila, sino uno que se reutiliza con cada hover.
  const hoveredAccountId = ref<string>('')
  const skinCanvas = ref<HTMLCanvasElement | null>(null)
  const previewSkinUrl = ref<string>('')
  const previewCapeUrl = ref<string>('')
  const previewSkinModel = ref<'classic' | 'slim'>('classic')
  const previewLoading = ref<boolean>(false)
  const previewCache = ref<Record<string, { skinUrl: string; capeUrl: string; model: 'classic' | 'slim' }>>({})
  let skinViewer: SkinViewer | null = null
  let previewLoadToken = 0

  // --- Vista, filtros, ordenación y paginación de la lista ---
  const viewMode = ref<'rows' | 'grid'>('rows')
  const pageSize = ref<string>('25')
  const currentPage = ref<number>(1)
  const serverFilter = ref<'all' | 'official' | 'external'>('all')
  const sortMode = ref<'az' | 'za'>('az')

  const serverFilterOptions = [
    { value: 'all', label: 'Todos los servidores' },
    { value: 'official', label: 'Solo oficial (StepLauncher)' },
    { value: 'external', label: 'Solo externos' },
  ]
  const sortOptions = [
    { value: 'az', label: 'A → Z' },
    { value: 'za', label: 'Z → A' },
  ]
  const pageSizeOptions = [
    { value: '25', label: '25 cuentas' },
    { value: '50', label: '50 cuentas' },
  ]

  // Cuentas según el buscador (la elegida primero, luego por nombre).
  const filtered = computed(() => {
    const term = query.value.trim().toLowerCase()
    let list = accounts.value.slice()
    if (term !== '') {
      list = list.filter(
        (entry) =>
          entry.name.toLowerCase().includes(term) || entry.username.toLowerCase().includes(term),
      )
    }
    // Filtra por servidor (oficial/externo).
    if (serverFilter.value === 'official') {
      list = list.filter((entry) => entry.type === 'authlib' && isOfficialAuthServer(entry.authServerUrl))
    } else if (serverFilter.value === 'external') {
      list = list.filter((entry) => entry.type === 'authlib' && !isOfficialAuthServer(entry.authServerUrl))
    }
    // Prioriza cuentas con servidor (authlib) sobre offline.
    const selected = selection.value?.id ?? ''
    list.sort((a, b) => {
      const aPin = a.custom?.pinned === '1'
      const bPin = b.custom?.pinned === '1'
      if (aPin !== bPin) return aPin ? -1 : 1
      // Authlib primero (oficiales y externos), luego offline.
      const aTypeOrder = a.type === 'authlib' ? 0 : 1
      const bTypeOrder = b.type === 'authlib' ? 0 : 1
      if (aTypeOrder !== bTypeOrder) return aTypeOrder - bTypeOrder
      if (a.id === selected && b.id !== selected) return -1
      if (b.id === selected && a.id !== selected) return 1
      if (sortMode.value === 'za') {
        return b.name.localeCompare(a.name, 'es')
      }
      return a.name.localeCompare(b.name, 'es')
    })
    return list
  })

  const pageItems = computed(() => {
    const base = filtered.value.length > 0 ? filtered.value : accounts.value
    const size = Math.max(1, Number(pageSize.value) || 25)
    const totalPages = Math.max(1, Math.ceil(base.length / size))
    const page = Math.min(Math.max(1, currentPage.value), totalPages)
    const start = (page - 1) * size
    return base.slice(start, start + size)
  })

  const pageCount = computed(() => {
    const size = Math.max(1, Number(pageSize.value) || 25)
    return Math.max(1, Math.ceil(filtered.value.length / size))
  })



  // Vuelve a la primera página cuando cambian filtros o tamaño.
  watch([query, serverFilter, sortMode, pageSize], () => {
    currentPage.value = 1
  })

  // Carga inicial (lista + elegida + avatares).
  async function load(): Promise<void> {
    loading.value = true
    loadError.value = ''
    try {
      await refreshAccounts()
      requestAvatars()
      void preloadCosmetics()
    } catch {
      loadError.value = 'No se pudieron cargar las cuentas.'
    } finally {
      loading.value = false
    }
  }

  // Reintenta la carga tras un error.
  function retry(): void {
    void load()
  }

  // Elige a mano (juego directo con esa cuenta).
  async function choose(id: string): Promise<void> {
    confirmDeleteId.value = ''
    const ok = await chooseAccount(id)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo elegir la cuenta.' })
    }
  }

  // Borra en dos toques (el primero arma, el segundo confirma).
  async function remove(id: string): Promise<void> {
    if (confirmDeleteId.value !== id) {
      confirmDeleteId.value = id
      return
    }
    confirmDeleteId.value = ''
    const ok = await deleteAccount(id)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo borrar la cuenta.' })
      return
    }
    await refreshAccounts()
  }

  // Renueva la sesión de una cuenta Yggdrasil (el evento recarga la lista).
  async function renew(id: string): Promise<void> {
    if (renewingIds.value.has(id)) {
      return
    }
    renewingIds.value = new Set(renewingIds.value).add(id)
    const started = await refreshAccountSession(id)
    if (!started) {
      const next = new Set(renewingIds.value)
      next.delete(id)
      renewingIds.value = next
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo renovar la sesión.' })
    }
  }

  // Atiende las renovaciones (los avatares los guarda la tienda; el login
  // lo lleva el formulario que lo arrancó).
  async function handleAccountEvent(event: BackendAccountEvent): Promise<void> {
    if (event.type === 'account_refresh' || event.type === 'account_refresh_all') {
      const next = new Set(renewingIds.value)
      if (event.id !== '') {
        next.delete(event.id)
      } else {
        next.clear()
      }
      renewingIds.value = next
      await refreshAccounts()
    }
  }

  // Marca o desmarca una cuenta como favorita (estrella).
  async function toggleFavorite(entry: PlayerAccount): Promise<void> {
    const current = entry.custom?.favorite === '1'
    await setAccountCustomProperty(entry.id, 'favorite', current ? '' : '1')
    await refreshAccounts()
  }

  // Fija o desfija una cuenta (aparece arriba y con marca).
  async function togglePin(entry: PlayerAccount): Promise<void> {
    const current = entry.custom?.pinned === '1'
    await setAccountCustomProperty(entry.id, 'pinned', current ? '' : '1')
    await refreshAccounts()
  }

  // Muestra u oculta el contacto privado de una cuenta.
  function toggleContact(id: string): void {
    const next = new Set(revealedContacts.value)
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    revealedContacts.value = next
  }

  // Abre el editor de una fila (nombre siempre; jugador solo en offline,
  // en Yggdrasil lo pone el servidor).
  function startEdit(entry: PlayerAccount): void {
    confirmDeleteId.value = ''
    editingId.value = entry.id
    editName.value = entry.name
    editUsername.value = entry.username
    editError.value = ''
  }

  // Cierra el editor sin guardar.
  function cancelEdit(): void {
    editingId.value = null
    editError.value = ''
  }

  // Guarda la edición (nombre visible y, en offline, también el jugador).
  async function saveEdit(entry: PlayerAccount): Promise<void> {
    const name = editName.value.trim()
    const username = entry.type === 'authlib' ? entry.username : editUsername.value.trim()
    if (name === '') {
      editError.value = 'El nombre visible no puede quedar vacío.'
      return
    }
    if (username === '' || (entry.type !== 'authlib' && !/^[A-Za-z0-9_]{3,16}$/.test(username))) {
      editError.value = 'El jugador solo puede tener letras, números y guion bajo (3–16 caracteres).'
      return
    }
    editError.value = ''
    savingEdit.value = true
    try {
      const updated = await updateAccount(entry.id, entry.type, name, username)
      if (updated === null) {
        editError.value = 'No se pudo guardar (sin comunicación con el launcher).'
        return
      }
      editingId.value = null
      await refreshAccounts()
      requestAvatars()
    } finally {
      savingEdit.value = false
    }
  }

  // Abre el alta con una clase ya elegida.
  function openAdd(kind: AccountKind): void {
    formKind.value = kind
    view.value = 'add'
  }

  // Abre el dashboard de una cuenta oficial.
  function openDashboard(entry: PlayerAccount): void {
    if (entry.type !== 'authlib' || !isOfficialAuthServer(entry.authServerUrl)) {
      return
    }
    dashboardAccount.value = entry
    view.value = 'dashboard'
  }

  // Vuelve al listado desde el dashboard.
  function backFromDashboard(): void {
    dashboardAccount.value = null
    view.value = 'list'
    void refreshAccounts().then(() => requestAvatars())
  }

  // Vuelve a la lista (tras dar de alta o cancelar, pidiendo su avatar).
  function backToList(): void {
    dashboardAccount.value = null
    view.value = 'list'
    void refreshAccounts().then(() => requestAvatars())
  }

  // Botón de volver de la barra superior: baja un nivel si lo hay (dashboard
  // o alta) y solo cierra el panel cuando ya está en la lista.
  function requestBack(): void {
    if (view.value === 'dashboard') {
      backFromDashboard()
      return
    }
    if (view.value === 'add') {
      backToList()
      return
    }
    emitClose()
  }

  // --- Vista previa 3D de la skin al pasar el ratón por una cuenta en línea ---
  // URL base del servicio (con barra final), igual que en el dashboard.
  function baseUrl(raw: string): string {
    const clean = raw.trim()
    if (clean === '') return ''
    return clean.endsWith('/') ? clean : `${clean}/`
  }

  // Solo las cuentas de authlib (Yggdrasil) tienen skin/capa remota; las
  // offline no enseñan nada.
  function isOnlineAccount(entry: PlayerAccount): boolean {
    return entry.type === 'authlib' && entry.uuid.trim() !== ''
  }

  // Engancha el canvas del visor (lo hace el template con :ref).
  function setSkinCanvas(element: unknown): void {
    skinCanvas.value = element instanceof HTMLCanvasElement ? element : null
  }

  // Sincroniza el visor con la skin y la capa cargadas para el hover.
  async function syncSkinViewer(): Promise<void> {
    if (skinCanvas.value === null) {
      skinViewer?.dispose()
      skinViewer = null
      return
    }
    if (previewSkinUrl.value === '') {
      skinViewer?.dispose()
      skinViewer = null
      return
    }
    if (skinViewer === null) {
      skinViewer = new SkinViewer({
        canvas: skinCanvas.value,
        width: 128,
        height: 180,
      })
    }
    try {
      await skinViewer.loadSkin(previewSkinUrl.value, {
        model: previewSkinModel.value === 'slim' ? 'slim' : 'auto-detect',
      })
      skinViewer.autoRotate = true
      skinViewer.autoRotateSpeed = 0.9
    } catch {
      // Ignoramos: URLs firmadas pueden fallar sin bloquear la lista.
    }
    if (previewCapeUrl.value !== '') {
      try {
        await skinViewer.loadCape(previewCapeUrl.value)
      } catch {
        // Ignoramos las capas que no se puedan cargar.
      }
    }
  }

  // Carga skin y capa del perfil firmado del servidor (igual que el dashboard).
  // Obtiene (y cachea) la skin y la capa de una cuenta en línea. Intenta
  // primero el backend (evita CORS en servidores de terceros); si no está
  // disponible (navegador de desarrollo o binding ausente) recurre al fetch
  // directo, igual que el panel de la cuenta oficial.
  async function fetchCosmetics(entry: PlayerAccount): Promise<{ skinUrl: string; capeUrl: string; model: 'classic' | 'slim' } | null> {
    const cached = previewCache.value[entry.id]
    if (cached !== undefined) return cached

    // 1) Backend (sin CORS, sirve para terceros y para StepLauncher).
    try {
      const mod = AccountBindings as unknown as Record<string, unknown>
      const fn = mod['GetAccountCosmetics']
      if (typeof fn === 'function') {
        const result = await (fn as (uuid: string, authServerUrl: string) => Promise<unknown>)(entry.uuid, entry.authServerUrl)
        const row = (result ?? {}) as { skinUrl?: unknown; capeUrl?: unknown; model?: unknown; slim?: unknown; arms?: unknown }
        const skinUrl = typeof row.skinUrl === 'string' ? row.skinUrl : ''
        const capeUrl = typeof row.capeUrl === 'string' ? row.capeUrl : ''
        const model: 'classic' | 'slim' = esSkinSlim(row) ? 'slim' : 'classic'
        const cachedEntry = { skinUrl, capeUrl, model }
        previewCache.value = { ...previewCache.value, [entry.id]: cachedEntry }
        return cachedEntry
      }
    } catch {
      // Sin binding o fallo de red: seguimos con el fetch directo.
    }

    // 2) Fetch directo (navegador de desarrollo o servidores con CORS).
    const base = baseUrl(entry.authServerUrl)
    if (base === '' || entry.uuid.trim() === '') return null
    try {
      const resp = await fetch(
        `${base}sessionserver/session/minecraft/profile/${entry.uuid}?unsigned=true`,
      )
      if (!resp.ok) throw new Error('profile')
      const profile = (await resp.json()) as {
        properties?: Array<{ name?: string; value?: string }>
      }
      const texProp = Array.isArray(profile.properties)
        ? profile.properties.find((p) => p?.name === 'textures')
        : undefined
      if (typeof texProp?.value !== 'string') throw new Error('no-textures')
      const decoded = JSON.parse(atob(texProp.value)) as {
        textures?: {
          SKIN?: { url?: string; metadata?: Record<string, unknown>; model?: unknown; slim?: unknown; arms?: unknown }
          CAPE?: { url?: string }
        }
      }
      const skin = decoded.textures?.SKIN
      const skinUrl = typeof skin?.url === 'string' ? skin.url : ''
      const capeUrl = typeof decoded.textures?.CAPE?.url === 'string' ? decoded.textures.CAPE.url : ''
      const model: 'classic' | 'slim' = esSkinSlim(skin) ? 'slim' : 'classic'
      const cachedEntry = { skinUrl, capeUrl, model }
      previewCache.value = { ...previewCache.value, [entry.id]: cachedEntry }
      return cachedEntry
    } catch {
      return null
    }
  }

  async function loadPreviewCosmetics(entry: PlayerAccount): Promise<void> {
    const token = previewLoadToken + 1
    previewLoadToken = token
    const cached = previewCache.value[entry.id]
    if (cached !== undefined) {
      if (hoveredAccountId.value !== entry.id) return
      previewSkinUrl.value = cached.skinUrl
      previewCapeUrl.value = cached.capeUrl
      previewSkinModel.value = cached.model
      previewLoading.value = false
      return
    }
    previewSkinUrl.value = ''
    previewCapeUrl.value = ''
    previewSkinModel.value = 'classic'
    previewLoading.value = true
    const result = await fetchCosmetics(entry)
    if (token !== previewLoadToken || hoveredAccountId.value !== entry.id) {
      // La caché ya quedó guardada aunque no estemos sobre la tarjeta.
      return
    }
    if (result !== null) {
      previewSkinUrl.value = result.skinUrl
      previewCapeUrl.value = result.capeUrl
      previewSkinModel.value = result.model
    }
    previewLoading.value = false
  }

  // Precarga las cosméticas de todas las cuentas en línea al abrir el panel,
  // para que el hover sea instantáneo en lugar de esperar a la red.
  async function preloadCosmetics(): Promise<void> {
    const targets = accounts.value.filter(isOnlineAccount)
    await Promise.allSettled(targets.map((entry) => fetchCosmetics(entry)))
  }

  // Entrada del ratón en una fila: activa el visor solo si es cuenta en línea.
  async function onRowEnter(entry: PlayerAccount): Promise<void> {
    if (!isOnlineAccount(entry)) {
      hoveredAccountId.value = ''
      return
    }
    hoveredAccountId.value = entry.id
    await loadPreviewCosmetics(entry)
  }

  // Salida del ratón de una fila: oculta el visor y libera el canvas.
  function onRowLeave(entry: PlayerAccount): void {
    if (hoveredAccountId.value !== entry.id) return
    hoveredAccountId.value = ''
    previewSkinUrl.value = ''
    previewCapeUrl.value = ''
    previewLoading.value = false
    skinViewer?.dispose()
    skinViewer = null
  }

  // Reactiva el visor cuando se monta el canvas o cambian las URLs.
  watch([skinCanvas, previewSkinUrl, previewCapeUrl, previewSkinModel], () => {
    void nextTick(() => {
      void syncSkinViewer()
    })
  }, { immediate: true })

  // Los eventos del backend se escuchan mientras el panel vive.
  let stopListening: (() => void) | null = null
  onMounted(() => {
    void load()
    stopListening = onAccountEvent((event) => {
      void handleAccountEvent(event)
    })
  })
  onUnmounted(() => {
    stopListening?.()
    stopListening = null
    skinViewer?.dispose()
    skinViewer = null
  })

  // Escape cierra el panel (pila global: lo de arriba cierra primero).
  useEscape(emitClose)

  return {
    accounts,
    selection,
    view,
    dashboardAccount,
    formKind,
    query,
    loading,
    loadError,
    filtered,
    confirmDeleteId,
    renewingIds,
    revealedContacts,
    editingId,
    editName,
    editUsername,
    editError,
    savingEdit,
    avatarFor,
    retry,
    choose,
    remove,
    renew,
    toggleContact,
    startEdit,
    cancelEdit,
    saveEdit,
    viewMode,
    pageSize,
    currentPage,
    serverFilter,
    sortMode,
    pageItems,
    pageCount,
    serverFilterOptions,
    sortOptions,
    pageSizeOptions,
    toggleFavorite,
    togglePin,
    openAdd,
    openDashboard,
    backToList,
    backFromDashboard,
    requestBack,
    setSkinCanvas,
    hoveredAccountId,
    previewSkinUrl,
    previewLoading,
    onRowEnter,
    onRowLeave,
    isOnlineAccount,
    accountTypeLabel,
    accountServerLabel,
    accountSessionLabel,
    maskContact,
    privateContactOf,
  }
}
