// Lógica del bootstrap: intro primero, carga real después, fade-out al final.
// Solo muestra mensajes interesantes (apariencia, fondo, ajustes y aplicado);
// la música se carga en silencio sin molestar al usuario.
// Sin comunicación con Wails ni guardado de datos: todo vale en memoria.
import { ref, watch } from 'vue'
import { useDirectoryMigration } from '@/Common/Composables/DirectoryMigration'
import {
  loadAppearanceFromBackend,
  loadUiScaleFromBackend,
  setCustomFontSlots,
} from '@/Common/Composables/Appearance'
import { loadBackgroundFromBackend } from '@/Common/Composables/Background'
import { fadeInBackgroundMusic, preloadBackgroundMusic } from '@/Common/Composables/BackgroundMusic'
import { loadBackendSettings, loadCustomFonts } from '@/Settings/SettingsBackend'
import type { BootstrapMode, BootstrapPhase } from './Types'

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
export function useBootstrap(
  emitDone: () => void,
  emitApplied: () => void,
  mode: BootstrapMode = 'startup',
) {
  // Fase visible: intro, carga con feedback y salida. En modo migración se
  // arranca en 'loading' (no se reproduce la intro).
  const phase = ref<BootstrapPhase>(mode === 'migration' ? 'loading' : 'intro')
  // Acción en curso (lo único que ve el usuario, sin textos secundarios).
  const status = ref<string>('Preparando el launcher…')
  // Progreso 0..100 de la caché inicial.
  const progress = ref<number>(0)
  // La secuencia solo corre una vez (la intro emite una sola vez).
  let started = false

  // El zoom arranca ya, en cuanto se crea el bootstrap: se aplica al toque
  // en cuanto responde el binding, sin esperar ni a la intro ni al resto de
  // preferencias (antes venía dentro de la carga de apariencia).
  const uiScaleReady = loadUiScaleFromBackend()
  // La apariencia (incluida la intro elegida) arranca ya también: tiene que
  // estar aplicada ANTES de que se monte la intro, o se vería la de fábrica.
  const appearanceReady = loadAppearanceFromBackend()

  // Corre la caché inicial: los pasos interesantes actualizan el texto,
  // los silenciosos (música, tipografías) solo mueven la barra.
  async function runLoadSequence(): Promise<void> {
    phase.value = 'loading'

    // 0. Zoom: primero y en silencio; ya venía cargando desde el inicio.
    await uiScaleReady

    // 1. Apariencia (ya venía cargando desde el inicio).
    status.value = 'Cargando apariencia…'
    {
      await appearanceReady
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

  // Pausa de migración: el panel tapa la app mientras el backend mueve todo
  // el contenido y recarga el motor con el nuevo workdir. El menú sigue
  // montado detrás, así que NO se emite 'applied' ni se reanima la entrada.
  async function runMigrationSequence(): Promise<void> {
    const migration = useDirectoryMigration()
    status.value = migration.status.value
    progress.value = migration.progress.value
    const stopMirror = watch([migration.status, migration.progress], () => {
      status.value = migration.status.value
      progress.value = migration.progress.value
    })
    await new Promise<void>((resolve) => {
      if (!migration.running.value) {
        resolve()
        return
      }
      const stop = watch(migration.running, (value) => {
        if (!value) {
          stop()
          resolve()
        }
      })
    })
    stopMirror()
    status.value = migration.result.value === true ? 'Carpeta aplicada' : 'No se pudo cambiar la carpeta'
    progress.value = 100
    phase.value = 'applying'
    await wait(900)
    phase.value = 'leaving'
    await wait(450)
    emitDone()
  }

  return { phase, status, progress, appearanceReady, onIntroFinished, runMigrationSequence }
}
