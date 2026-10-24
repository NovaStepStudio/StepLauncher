// Lógica del paso final (Terminado).
// Resume lo que el usuario dejó hecho leyendo el estado real (la paleta
// puesta, la cuenta elegida y si hay alguna versión instalada) y arma la
// despedida. No guarda nada: el cierre es cosa de la pantalla
// (useWelcome.finish), que es la que marca el primer inicio como cerrado.
import { computed } from 'vue'
import PaletteIcon from '@animated-color-icons/lucide-vue/Palette.vue'
import UserCheckIcon from '@animated-color-icons/lucide-vue/UserCheck.vue'
import PackageIcon from '@animated-color-icons/lucide-vue/Package.vue'
import { useAccountStore } from '@/Accounts/Store'
import { accountServerLabel } from '@/Accounts/Types'
import { useDownloads } from '@/Downloads/Downloads'
import { WELCOME_PALETTES, isPaletteActive } from '../../Palettes'

export function useStepDone() {
  // Estado real de la aplicación para el resumen.
  const { selection } = useAccountStore()
  const { versions } = useDownloads()

  // Hay alguna versión ya instalada (si no, el resumen lo dice claro).
  const installed = computed<boolean>(() => versions.value.some((entry) => entry.installed))

  // Resumen: cada fila lleva a su apartado (el salto es interno).
  const summary = computed(() => {
    // Paleta: la que está puesta ahora mismo.
    const palette = WELCOME_PALETTES.find((entry) => isPaletteActive(entry))
    // Cuenta: la elegida, o el aviso de que aún no hay ninguna.
    const account = selection.value
    return [
      {
        step: 'personalize',
        icon: PaletteIcon,
        title: 'Apariencia',
        detail:
          palette === undefined
            ? 'Colores a tu gusto (los has afinado a mano)'
            : `Paleta ${palette.name}, con tus efectos`,
      },
      {
        step: 'account',
        icon: UserCheckIcon,
        title: 'Cuenta',
        detail:
          account === null
            ? 'Sin cuenta todavía: la creas desde Cuenta en el menú'
            : `${account.username} · ${accountServerLabel(account)}`,
      },
      {
        step: 'almost',
        icon: PackageIcon,
        title: 'Versiones',
        detail: installed.value
          ? 'Ya tienes Minecraft en el launcher'
          : 'Sin versiones todavía (descárgalas cuando quieras)',
      },
    ]
  })

  return { summary }
}