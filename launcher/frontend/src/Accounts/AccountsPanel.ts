// Lógica del panel de cuentas (lista, alta y selección).
// La lista y la elegida viven en la tienda compartida (Store.ts): la tarjeta
// del menú enseña lo mismo en vivo. Los avatares se piden al backend una vez
// por apertura (llegan por account_assets con caché en disco) y las sesiones
// se renuevan a mano (account_refresh). El login lo lleva el formulario con
// sus propios eventos. Los textos van en la plantilla.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import { useEscape } from '@/Common/Composables/Escape'
import {
  deleteAccount,
  onAccountEvent,
  refreshAccountSession,
  updateAccount,
  type BackendAccountEvent,
} from '@/Common/NativeWails/Index'
import { useAccountStore } from './Store'
import {
  accountServerLabel,
  accountTypeLabel,
  maskContact,
  privateContactOf,
  type AccountKind,
  type AccountsView,
  type PlayerAccount,
} from './Types'

// Crea el estado del panel. Recibe el cierre ya cableado desde el .vue.
export function useAccountsPanel(emitClose: () => void) {
  const { accounts, selection, refreshAccounts, chooseAccount, avatarFor, requestAvatars } =
    useAccountStore()

  // Vista visible (lista o alta).
  const view = ref<AccountsView>('list')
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

  // Cuentas según el buscador (la elegida primero, luego por nombre).
  const filtered = computed(() => {
    const term = query.value.trim().toLowerCase()
    const list = term === ''
      ? accounts.value.slice()
      : accounts.value.filter(
        (entry) =>
          entry.name.toLowerCase().includes(term) || entry.username.toLowerCase().includes(term),
      )
    const selected = selection.value?.id ?? ''
    list.sort((a, b) => {
      if ((a.id === selected) !== (b.id === selected)) {
        return a.id === selected ? -1 : 1
      }
      return a.name.localeCompare(b.name, 'es')
    })
    return list
  })

  // Carga inicial (lista + elegida + avatares).
  async function load(): Promise<void> {
    loading.value = true
    loadError.value = ''
    try {
      await refreshAccounts()
      requestAvatars()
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

  // Vuelve a la lista (tras dar de alta o cancelar, pidiendo su avatar).
  function backToList(): void {
    view.value = 'list'
    void refreshAccounts().then(() => requestAvatars())
  }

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
  })

  // Escape cierra el panel (pila global: lo de arriba cierra primero).
  useEscape(emitClose)

  return {
    accounts,
    selection,
    view,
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
    openAdd,
    backToList,
    accountTypeLabel,
    accountServerLabel,
    maskContact,
    privateContactOf,
  }
}
