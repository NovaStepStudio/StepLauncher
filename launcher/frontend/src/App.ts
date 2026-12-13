// Lógica raíz de la app (solo datos de la cáscara).
// El bootstrap cachea lo necesario (apariencia, fondo, música, ajustes y
// fuentes); en su fase final monta el menú detrás para que fondo y colores
// ya estén aplicados al quitar el panel, y las entradas se ven al entregar.
// La pantalla de bienvenida se consulta al terminar el arranque y, si el
// launcher es la primera vez, se monta ENCIMA del menú (su panel es
// translúcido: el usuario ve su launcher real detrás mientras la recorre).
// El sondeo de internet se arma aquí (de él viven los badges de Descargas,
// Noticias y Mods); el aviso de cuenta sin conexión espera al menú a la vista.
// Los atajos globales (zoom y los que vengan) se registran al importar.
import { ref } from 'vue'
import '@/Common/Composables/Shortcuts'
import { startConnectivityWatch } from '@/Common/Composables/Connectivity'
import { startOfflineAccountGuard } from '@/Accounts/OfflineGuard'
import { useDirectoryMigration } from '@/Common/Composables/DirectoryMigration'
import { useGameSession } from '@/Common/Composables/GameSession'
import { getFirstLaunch, resumePendingGame } from '@/Common/NativeWails/Index'

// Nombre visible en la cáscara (se usa como atributo en la plantilla).
export function useAppShell() {
  // Sondeo de la conexión (uno solo para toda la app).
  startConnectivityWatch()

  const appName = 'StepLauncher'

  // Menú montado detrás del bootstrap (fase "Aplicando configuración").
  const menuMounted = ref<boolean>(false)
  // El menú entra cuando el bootstrap termina (nada se anima detrás del panel).
  const bootstrapped = ref<boolean>(false)
  // La bienvenida está montada encima (solo si es el primer arranque).
  const welcomeVisible = ref<boolean>(false)
  // La mudanza de carpeta reutiliza el bootstrap como pausa. No se toca
  // bootstrapped ni menuMounted: el menú sigue ahí, sin reanimarse.
  const migration = useDirectoryMigration()
  // Partida en marcha: desmonta el menú y deja el modo reposo detrás del juego.
  const { activeGame } = useGameSession()

  // Monta el menú detrás del panel (lo llama el bootstrap al aplicar).
  function mountMenu(): void {
    menuMounted.value = true
  }

  // Marca el arranque como listo (lo llama el bootstrap al hacer done).
  function markBootstrapped(): void {
    bootstrapped.value = true
    // El aviso de "cuenta online sin internet" se arma con el menú ya a la
    // vista: durante el arranque el usuario no vería de dónde sale.
    startOfflineAccountGuard()
    // La bienvenida se consulta con la app ya pintada (si se montara durante
    // el arranque, aparecería detrás del panel y sus entradas no se verían).
    void checkWelcome()
    // Si el arranque viene de un reinicio para jugar otra partida, se retoma
    // aquí (Android: una JVM por proceso).
    void resumePendingGame()
  }

  // Pregunta al backend si es el primer arranque. Sin binding o sin backend
  // se asume que no: así una avería nunca deja al usuario atrapado aquí.
  async function checkWelcome(): Promise<void> {
    try {
      const first = await getFirstLaunch()
      welcomeVisible.value = first === true
    } catch {
      welcomeVisible.value = false
    }
  }

  // Cierra la bienvenida (la propia pantalla ya marcó el primer arranque
  // como cerrado en el backend, así que no vuelve a salir).
  function hideWelcome(): void {
    welcomeVisible.value = false
  }

  return {
    appName,
    menuMounted,
    bootstrapped,
    welcomeVisible,
    activeGame,
    migrationActive: migration.active,
    clearMigration: migration.clear,
    mountMenu,
    markBootstrapped,
    hideWelcome,
  }
}