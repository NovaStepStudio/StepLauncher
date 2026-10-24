// Estado global de la conexión a internet.
// Un solo sondeo periódico para toda la app (el backend ya cachea el dial), de
// aquí leen los badges de Descargas, Noticias y Mods, y el aviso de cuenta
// online sin red. Sin backend (navegador de desarrollo) se cae a los eventos
// del navegador; hasta el primer sondeo se supone que hay red, para que nada
// encienda badges al arrancar.
import { computed, ref } from 'vue'
import { IsOnline } from '@/Common/NativeWails/Index'

// Hay internet (optimista hasta el primer sondeo).
const online = ref<boolean>(true)
// Ya llegó alguna respuesta (sin esto, "sin conexión" sería el valor inicial).
const probed = ref<boolean>(false)
// El sondeo ya está armado (una sola vez para toda la app).
let watching = false

// Cada cuánto se pregunta al backend.
const POLL_MS = 15000

// Sondea una vez y deja el estado al día. El backend responde cacheado, así que
// preguntar cada poco no cuesta un dial cada vez.
async function probe(): Promise<void> {
  const fromBackend = await IsOnline()
  if (fromBackend !== null) {
    online.value = fromBackend
    probed.value = true
    return
  }
  // Sin backend: el navegador sabe si hay red (solo en desarrollo).
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    online.value = navigator.onLine
    probed.value = true
  }
}

// El sistema avisa de que se ha ido la red: se marca al momento (no hace falta
// esperar al siguiente sondeo para pintar los badges).
function onBrowserOffline(): void {
  online.value = false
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