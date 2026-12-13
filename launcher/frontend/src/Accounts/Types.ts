// Tipos del dominio Accounts (panel completo de cuentas, no widget).
// Identificadores en inglés; textos visibles en español (van en el composable).
// El modelo crudo del backend (AccountInfo) vive en NativeWails: el dominio
// trabaja con PlayerAccount ya normalizado.

// Servidor Yggdrasil oficial de StepLauncher (worker `steplauncher-yggdrasil`;
// las cuentas viven en la API y el Yggdrasil las valida vía su servicio
// interno). La cuenta StepLauncher es un login Yggdrasil contra esta URL;
// las de terceros usan la URL propia.
export const STEPLAUNCHER_YGGDRASIL_URL = 'https://steplauncher-yggdrasil.stepnicka012.workers.dev/'

// Alta elegida en el formulario (offline, StepLauncher o servidor de terceros).
export type AccountKind = 'offline' | 'steplauncher' | 'custom'

// Vista del panel: lista de cuentas, alta de una nueva o dashboard de una
// cuenta oficial.
export type AccountsView = 'list' | 'add' | 'dashboard'

// Cuenta visible ya normalizada (reexportada del puente para import corto).
export type { PlayerAccount } from '@/Common/NativeWails/Index'

// Etiqueta visible de la clase de cuenta.
export function accountTypeLabel(type: string): string {
  if (type === 'authlib') {
    return 'Yggdrasil'
  }
  return 'Offline'
}

// Dice si un texto es un contacto privado (email del login, nunca el jugador).
export function isPrivateContact(value: string): boolean {
  return value.includes('@')
}

// Enmascara un contacto (s••••••@dominio) hasta que se revele a mano.
export function maskContact(value: string): string {
  const at = value.indexOf('@')
  if (at <= 0) {
    return value
  }
  return `${value.charAt(0)}••••••@${value.slice(at + 1)}`
}

// Contacto privado de una cuenta (vacío si no hay nada que ocultar): el
// nombre con el que se entró, cuando es un email distinto del jugador.
export function privateContactOf(account: { name: string; username: string }): string {
  const name = account.name.trim()
  if (name === '' || !isPrivateContact(name)) {
    return ''
  }
  return name.toLowerCase() === account.username.trim().toLowerCase() ? '' : name
}

// Fecha del backend (ISO) → texto corto en español ("1 nov 2026, 21:23").
// Si el texto no es una fecha válida se devuelve tal cual: nunca se inventa
// una fecha a partir de algo que no lo es.
export function formatAccountDate(value: string): string {
  const raw = value.trim()
  if (raw === '') {
    return ''
  }
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) {
    return raw
  }
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function isOfficialAuthServer(url: string): boolean {
  return (
    url.trim().replace(/\/+$/, '').toLowerCase() ===
    STEPLAUNCHER_YGGDRASIL_URL.replace(/\/+$/, '').toLowerCase()
  )
}

// Alias interno usado por accountServerLabel (no exporta otra pública).
function isOfficialServer(url: string): boolean {
  return isOfficialAuthServer(url)
}

// Etiqueta visible del servidor (StepLauncher, anfitrión de terceros u Offline).
export function accountServerLabel(account: { type: string; authServerUrl: string; serverName: string }): string {
  if (account.type !== 'authlib') {
    return 'Offline'
  }
  if (isOfficialServer(account.authServerUrl)) {
    return 'StepLauncher'
  }
  const named = account.serverName.trim()
  if (named !== '') {
    return named
  }
  try {
    const host = new URL(account.authServerUrl).host
    return host !== '' ? host : 'Servidor externo'
  } catch {
    return 'Servidor externo'
  }
}

// Estado de sesión visible (las cuentas offline no tienen sesión remota).
export function accountSessionLabel(account: { type: string; sessionValid: boolean }): string {
  if (account.type !== 'authlib') {
    return 'Sin conexión'
  }
  return account.sessionValid ? 'Sesión activa' : 'Sesión por renovar'
}
