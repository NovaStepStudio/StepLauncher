// Tienda compartida de cuentas (vive en el módulo, no en el panel): así la
// tarjeta del menú y el panel leen y escriben lo mismo y la elegida se ve en
// vivo al cerrar el panel. Sin backend la lista queda vacía y la tarjeta
// enseña el invitado de siempre.
// Identificadores en inglés; comentarios en español.
import { computed, ref } from 'vue'
import {
  getSelectedAccount,
  listAccounts,
  onAccountEvent,
  requestAccountAssets,
  selectAccount,
  type BackendAccountEvent,
  type PlayerAccount,
} from '@/Common/NativeWails/Index'

// Cuentas guardadas en el backend.
const accounts = ref<PlayerAccount[]>([])
// Id de la elegida (vacío = ninguna).
const selectedAccountId = ref<string>('')
// Avatares resueltos (id → data URL de la cabeza).
const avatars = ref<Record<string, string>>({})
// Ya se cargó una vez (no se repite en cada montaje).
let loaded = false
// Vuelo en curso (los montajes lo comparten, no lo duplican).
let inflight: Promise<void> | null = null
// Eventos ya escuchados (una sola suscripción para toda la app).
let eventsArmed = false

// Guarda el avatar que trae un evento (solo URLs de imagen).
function storeAvatar(id: string, data: Record<string, unknown>): void {
  if (id === '') {
    return
  }
  const assets = data['assets'] as { avatarDataUrl?: unknown } | null | undefined
  const url =
    assets !== null && assets !== undefined && typeof assets.avatarDataUrl === 'string'
      ? assets.avatarDataUrl
      : ''
  if (url !== '') {
    avatars.value = { ...avatars.value, [id]: url }
  }
}

// Crea el cableado compartido (lista + elegida efectiva).
export function useAccountStore() {
  // Elegida efectiva: la marcada si sigue existiendo, si no la primera.
  const selection = computed<PlayerAccount | null>(() => {
    const marked = accounts.value.find((entry) => entry.id === selectedAccountId.value) ?? null
    return marked ?? accounts.value[0] ?? null
  })

  // Recarga la lista y la elegida desde el backend.
  async function refreshAccounts(): Promise<void> {
    if (inflight !== null) {
      await inflight
      return
    }
    inflight = (async () => {
      const [listed, selected] = await Promise.all([listAccounts(), getSelectedAccount()])
      accounts.value = listed
      selectedAccountId.value = selected
      loaded = true
      requestAvatars()
    })()
    try {
      await inflight
    } finally {
      inflight = null
    }
  }

  // Elige a mano (se guarda al toque en el backend).
  async function chooseAccount(id: string): Promise<boolean> {
    const ok = await selectAccount(id)
    if (ok) {
      selectedAccountId.value = id
    }
    return ok
  }

  // Avatar de una cuenta (vacío = aún sin resolver).
  function avatarFor(id: string): string {
    return avatars.value[id] ?? ''
  }

  // Pide los avatares que faltan (el backend los cachea en disco).
  function requestAvatars(): void {
    for (const entry of accounts.value) {
      if (avatars.value[entry.id] === undefined) {
        void requestAccountAssets(entry.id)
      }
    }
  }

  // Escucha los avatares y recarga la lista al renovarse una sesión (una
  // sola vez: la tarjeta del menú vive toda la sesión y el panel reusa esto).
  function ensureAccountEvents(): void {
    if (eventsArmed) {
      return
    }
    eventsArmed = true
    onAccountEvent((event: BackendAccountEvent) => {
      if (event.type === 'account_assets') {
        storeAvatar(event.id, event.data)
        return
      }
      if (event.type === 'account_refresh' || event.type === 'account_refresh_all') {
        void refreshAccounts()
      }
    })
  }

  // Carga perezosa (el menú y el panel la piden al montar).
  if (!loaded) {
    void refreshAccounts()
  }
  ensureAccountEvents()
  return { accounts, selectedAccountId, selection, refreshAccounts, chooseAccount, avatars, avatarFor, requestAvatars }
}
