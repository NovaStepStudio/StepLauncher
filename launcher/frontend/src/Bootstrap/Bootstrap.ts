// Lógica del bootstrap: intro primero, carga real después, fade-out al final.
// Solo muestra mensajes interesantes (apariencia, fondo, ajustes y aplicado);
// la música se carga en silencio sin molestar al usuario.
// Sin comunicación con Wails ni guardado de datos: todo vale en memoria.
import { ref } from 'vue'
import { loadAppearanceFromBackend, setCustomFontSlots } from '@/Common/Composables/Appearance'
import { loadBackgroundFromBackend } from '@/Common/Composables/Background'
import { fadeInBackgroundMusic, preloadBackgroundMusic } from '@/Common/Composables/BackgroundMusic'
import { loadBackendSettings, loadCustomFonts } from '@/Settings/SettingsBackend'
import type { BootstrapPhase } from './Types'

// Espera simple entre fases (transiciones visibles sin bloquear el hilo).
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

// Pausa final con el menú ya montado detrás (la config se ve aplicada
// antes de quitar el panel, sin cortes al entregar el menú).
const APPLY_HOLD_MS = 2500

// Crea el estado del bootstrap. Avisa con applied al montar el menú detrás
// (ahí la app pinta el fondo real) y con done al terminar el fade-out.
export function useBootstrap(emitDone: () => void, emitApplied: () => void) {
  // Fase visible: intro, carga con feedback y salida.
  const phase = ref<BootstrapPhase>('intro')
  // Acción en curso (lo único que ve el usuario, sin textos secundarios).
  const status = ref<string>('Preparando el launcher…')
  // Progreso 0..100 de la caché inicial.
  const progress = ref<number>(0)
  // La secuencia solo corre una vez (la intro emite una sola vez).
  let started = false

  // Corre la caché inicial: los pasos interesantes actualizan el texto,
  // los silenciosos (música, tipografías) solo mueven la barra.
  async function runLoadSequence(): Promise<void> {
    phase.value = 'loading'

    // 1. Apariencia (colores y estilo del usuario).
    status.value = 'Cargando apariencia…'
    {
      try {
        await loadAppearanceFromBackend()
      } catch {
        // Sin backend: valen los defectos ya aplicados.
      }
      progress.value = 30
    }

    // 2. Fondo del usuario.
    status.value = 'Cargando fondo…'
    {
      try {
        await loadBackgroundFromBackend()
      } catch {
        // Sin backend: vale el fondo de fábrica.
      }
      progress.value = 55
    }

    // 3. Música de fondo en silencio (precarga sin mostrar nada).
    let musicReady = false
    {
      try {
        const preload = await preloadBackgroundMusic()
        musicReady = preload.ready
      } catch {
        musicReady = false
      }
      progress.value = 70
    }

    // 4. Ajustes (foto completa para que el panel abra al instante).
    status.value = 'Cargando ajustes…'
    {
      try {
        await loadBackendSettings()
      } catch {
        // Sin backend: el panel cargará sus defectos al abrirse.
      }
      progress.value = 85
    }

    // 5. Tipografías importadas (registros + @font-face; sin backend quedan
    // vacías y mandan las empaquetadas).
    status.value = 'Cargando tipografías…'
    {
      try {
        await loadCustomFonts()
      } catch {
        setCustomFontSlots([])
      }
      progress.value = 100
    }

    // 6. Fade-in de la música en silencio antes de quitar el panel.
    if (musicReady) {
      void fadeInBackgroundMusic(1800)
      await wait(700)
    } else {
      await wait(350)
    }

    // 7. Aplicado real con el panel puesto: monta el menú detrás (fondo y
    // colores ya aplicados) y lo sostiene 2500 ms para que al quitar el
    // panel el launcher aparezca completo, sin cortes.
    phase.value = 'applying'
    status.value = 'Aplicando configuración…'
    emitApplied()
    await wait(APPLY_HOLD_MS)

    // Salida con fade-out y entrega del menú.
    phase.value = 'leaving'
    await wait(450)
    emitDone()
  }

  // La intro avisa tras iluminar el nombre (aterrizaje + pausa): ahí empieza el feedback real.
  function onIntroFinished(): void {
    if (started) {
      return
    }
    started = true
    void runLoadSequence()
  }

  return { phase, status, progress, onIntroFinished }
}
