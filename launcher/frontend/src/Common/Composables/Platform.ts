// Detección de plataforma para la interfaz. Android no tiene bandeja,
// autostart, ventana que maximizar ni atajos de teclado útiles: esas opciones
// se ocultan en el panel de ajustes y en la bienvenida.
//
// El puente Java de Wails expone `window.wails.platform()` (devuelve
// "android"). En el navegador de desarrollo no existe, así que se cae al
// userAgent. Es una lectura sincrónica y única: la plataforma no cambia en
// tiempo de ejecución.
// Identificadores en inglés; comentarios y textos en español.

function detectAndroid(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  const native = (window as unknown as { wails?: { platform?: () => string } }).wails
  try {
    const name = native?.platform?.()
    if (typeof name === 'string' && name.trim().toLowerCase() === 'android') {
      return true
    }
  } catch {
    // Sin puente nativo: se decide con el userAgent.
  }
  return /android/i.test(window.navigator?.userAgent ?? '')
}

// True cuando la app corre en Android (APK), false en escritorio y en dev.
export const isAndroid: boolean = detectAndroid()
