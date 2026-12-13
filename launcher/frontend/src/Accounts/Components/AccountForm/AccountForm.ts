// Lógica del alta de cuentas (offline, StepLauncher o servidor externo).
// Offline crea al toque con solo el nombre; Yggdrasil (propio o de terceros)
// arranca el login del backend y espera su evento account_login (con
// cancelación). Cada servidor se entra con su usuario y su contraseña.
// Los textos van en la plantilla.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  cancelAuthlibLogin,
  createOfflineAccount,
  onAccountEvent,
  startAuthlibLogin,
  type BackendAccountEvent,
  type PlayerAccount,
} from '@/Common/NativeWails/Index'
import { useAccountStore } from '../../Store'
import { STEPLAUNCHER_YGGDRASIL_URL, type AccountKind } from '../../Types'

// Nombre válido como en el backend (solo letras, números y guion bajo, 3-16).
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/

// Props del formulario.
export interface AccountFormProps {
  // Alta elegida (la pone el panel con sus tarjetas).
  kind: AccountKind
}

// Normaliza una URL de servidor (con esquema y barra final, como pide el
// backend para resolver el descubrimiento del servidor).
function normalizeServerUrl(raw: string): string {
  let clean = raw.trim()
  if (clean === '') {
    return ''
  }
  if (!clean.includes('://')) {
    clean = `https://${clean}`
  }
  return clean.endsWith('/') ? clean : `${clean}/`
}

// Crea el cableado del formulario.
export function useAccountForm(props: AccountFormProps, emitDone: () => void) {
  const { refreshAccounts, chooseAccount } = useAccountStore()

  // Nombre de la offline.
  const offlineName = ref<string>('')
  // Identidad del login (email o usuario) y contraseña.
  const identity = ref<string>('')
  const password = ref<string>('')
  // URL del servidor externo (la oficial va fija).
  const serverUrl = ref<string>('')
  // Error visible del formulario (vacío = sin error).
  const formError = ref<string>('')
  // Alta o login en curso.
  const busy = ref<boolean>(false)
  // Login Yggdrasil esperando su evento.
  const waitingLogin = ref<boolean>(false)

  // Servidor efectivo (el oficial fijo o el externo escrito a mano).
  const effectiveServerUrl = computed<string>(() =>
    props.kind === 'custom' ? normalizeServerUrl(serverUrl.value) : STEPLAUNCHER_YGGDRASIL_URL,
  )

  // Limpia los campos al cambiar de clase.
  watch(
    () => props.kind,
    () => {
      offlineName.value = ''
      identity.value = ''
      password.value = ''
      serverUrl.value = ''
      formError.value = ''
    },
  )

  // Da de alta la offline (solo pide el nombre).
  async function submitOffline(): Promise<void> {
    const name = offlineName.value.trim()
    if (!USERNAME_PATTERN.test(name)) {
      formError.value = 'El nombre solo puede tener letras, números y guion bajo (3–16 caracteres).'
      return
    }
    formError.value = ''
    busy.value = true
    try {
      const created: PlayerAccount | null = await createOfflineAccount(name)
      if (created === null) {
        formError.value = 'No se pudo crear la cuenta (sin comunicación con el launcher).'
        return
      }
      await refreshAccounts()
      await chooseAccount(created.id)
      emitDone()
    } finally {
      busy.value = false
    }
  }

  // Arranca el login Yggdrasil (el resultado llega por evento).
  async function submitLogin(): Promise<void> {
    const server = effectiveServerUrl.value
    if (server === '') {
      formError.value = 'Escribe la dirección del servidor (p. ej. https://auth.ejemplo.com/).'
      return
    }
    if (identity.value.trim() === '' || password.value === '') {
      formError.value = 'Escribe tu usuario y tu contraseña.'
      return
    }
    formError.value = ''
    busy.value = true
    const started = await startAuthlibLogin({
      authServerUrl: server,
      username: identity.value.trim(),
      password: password.value,
    })
    if (!started) {
      busy.value = false
      formError.value = 'No se pudo contactar con el launcher (sin backend).'
      return
    }
    waitingLogin.value = true
  }

  // Cancela el login en curso.
  async function cancelLogin(): Promise<void> {
    waitingLogin.value = false
    busy.value = false
    await cancelAuthlibLogin()
  }

  // Atiende el resultado del login (solo el que arrancó este formulario).
  async function handleAccountEvent(event: BackendAccountEvent): Promise<void> {
    if (event.type !== 'account_login' || !waitingLogin.value) {
      return
    }
    waitingLogin.value = false
    busy.value = false
    const data = event.data
    if (data['ok'] !== true) {
      const reason = typeof data['error'] === 'string' ? (data['error'] as string) : ''
      formError.value = reason !== '' ? reason : 'No se pudo iniciar sesión.'
      return
    }
    password.value = ''
    await refreshAccounts()
    const account = data['account'] as { id?: unknown } | null | undefined
    const id = account !== null && account !== undefined && typeof account.id === 'string' ? account.id : ''
    if (id !== '') {
      await chooseAccount(id)
    }
    emitDone()
  }

  // Los eventos del backend se escuchan mientras el formulario vive.
  let stopListening: (() => void) | null = null
  onMounted(() => {
    stopListening = onAccountEvent((event) => {
      void handleAccountEvent(event)
    })
  })
  onUnmounted(() => {
    stopListening?.()
    stopListening = null
  })

  return {
    offlineName,
    identity,
    password,
    serverUrl,
    formError,
    busy,
    waitingLogin,
    effectiveServerUrl,
    submitOffline,
    submitLogin,
    cancelLogin,
  }
}