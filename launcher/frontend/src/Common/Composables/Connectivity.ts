// Estado global de la conexión a internet.
// Un solo sondeo periódico para toda la app (el backend ya cachea el dial), de
// aquí leen los badges de Descargas, Noticias y Mods, y el aviso de cuenta
// online sin red. Sin backend (navegador de desarrollo) no se marca offline:
// solo se usa el navegador como pista positiva. Hasta confirmar un corte se
// supone que hay red, para que nada encienda badges al arrancar.
import { computed, ref } from 'vue'
import { IsOnline } from '@/Common/NativeWails/Index'

// Hay internet (optimista hasta el primer sondeo).
const online = ref<boolean>(true)
// Ya llegó alguna respuesta del backend (sin esto, "sin conexión" sería el
// valor inicial).
const probed = ref<boolean>(false)
// Fallos seguidos del sondeo. Uno suelto no basta: un firewall que bloquea la
// IP de prueba o un corte momentáneo encendían el aviso de "sin internet".
let consecutiveFailures = 0
// El sondeo ya está armado (una sola vez para toda la app).
let watching = false

// Cada cuánto se pregunta al backend.
const POLL_MS = 15000

// Sondas seguidas necesarias para dar la conexión por perdida.
const FAILURES_BEFORE_OFFLINE = 2

// Sondea una vez y deja el estado al día. El backend responde cacheado, así que
// preguntar cada poco no cuesta un dial cada vez.
async function probe(): Promise<void> {
  const fromBackend = await IsOnline()
  if (fromBackend === null) {
    // Sin backend (navegador de desarrollo) o con el binding todavía sin
    // cargar. No se da la red por perdida: hay entornos (WebKitGTK) donde
    // `navigator.onLine` dice "false" aunque todo funcione, y eso encendía
    // avisos falsos. Solo se usa como pista positiva.
    if (typeof navigator !== 'undefined' && navigator.onLine === true) {
      consecutiveFailures = 0
      online.value = true
    }
    return
  }

  probed.value = true
  if (fromBackend) {
    consecutiveFailures = 0
    online.value = true
    return
  }

  consecutiveFailures += 1
  // Un único dial fallido no demuestra que no haya internet: se espera al
  // siguiente sondeo para confirmarlo antes de pintar badges o avisar.
  if (consecutiveFailures >= FAILURES_BEFORE_OFFLINE) {
    online.value = false
  }
}

// El sistema avisa de que se ha ido la red. No se marca al momento: en algunos
// webviews el evento se dispara sin motivo, así que se confirma con un sondeo
// y su margen de dos fallos.
function onBrowserOffline(): void {
  void probe()
}

// Al volver la red no se da por hecho: se vuelve a preguntar (un "online" del
// navegador no siempre significa que haya salida real).
function onBrowserOnline(): void {
  void probe()
}

// Arma el sondeo periódico y los eventos del navegador (una sola vez).
export function startConnectivityWatch(): void {
  if (watching) {
    return
  }
  watching = true
  void probe()
  window.setInterval(() => {
    void probe()
  }, POLL_MS)
  window.addEventListener('offline', onBrowserOffline)
  window.addEventListener('online', onBrowserOnline)
}

// Hay internet (referencia reactiva para plantillas y badges).
export const isOnline = online

// Se quedó sin internet (solo cuenta si ya hubo alguna respuesta).
export const isOffline = computed<boolean>(() => probed.value && !online.value)