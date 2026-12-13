// Estado de la ventana del launcher (pantalla completa).
// Compartido entre el interruptor de Ajustes > General > Sistema y el atajo
// F11: los dos mandan sobre el mismo ajuste, así que viven en un solo sitio
// (estado a nivel de módulo, como el zoom o los atajos). El backend lo
// persiste en launcher_config.json (launcher.fullscreen) y lo aplica en vivo.
// Identificadores en inglés; comentarios y textos en español.
import { ref } from 'vue'
import { SetLauncherFullscreen as callSetFullscreen } from '@/Common/NativeWails/Index'
import { isAndroid } from './Platform'

// Si el launcher está a pantalla completa ahora mismo.
const launcherFullscreen = ref<boolean>(false)

// Pone (o quita) la pantalla completa del launcher. El estado local se
// actualiza siempre: aunque el backend no esté, el atajo y el interruptor no se
// descuadran.
export function setLauncherFullscreen(value: boolean): Promise<void> {
  launcherFullscreen.value = value
  // Android no tiene ventana que maximizar (ni con F11): no se llama al backend.
  if (isAndroid) {
    return Promise.resolve()
  }
  return callSetFullscreen(value)
}

// Pone la pantalla completa con el valor leído del backend (al abrir ajustes).
export function syncLauncherFullscreen(value: boolean): void {
  launcherFullscreen.value = value
}

// Alterna la pantalla completa del launcher (lo usa el atajo F11).
export function toggleLauncherFullscreen(): void {
  void setLauncherFullscreen(!launcherFullscreen.value)
}
