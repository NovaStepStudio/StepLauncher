// Lógica del paso de Crear una cuenta.
// Reutiliza el formulario de alta del propio panel de cuentas (AccountForm),
// así que no hay dos formularios que mantener. Las tres clases posibles son
// las mismas: la oficial de StepLauncher (recomendada, con su alta en la web),
// una sin conexión y la de un servidor Yggdrasil propio.
import { computed, ref } from 'vue'
import Shield from '@animated-color-icons/lucide-vue/Shield.vue'
import User from '@animated-color-icons/lucide-vue/User.vue'
import Server from '@animated-color-icons/lucide-vue/Server.vue'
import { openExternalLink } from '@/Common/NativeWails/Index'
import { notify } from '@/Common/Components/Ui/Index'
import { useAccountStore } from '@/Accounts/Store'
import { accountServerLabel, type AccountKind } from '@/Accounts/Types'
import { WELCOME_STEPS } from '../../Types'

// Alta de la cuenta oficial en la web (se abre en el navegador del sistema).
const AUTH_URL = 'https://steplauncher.pages.dev/auth'

export function useStepAccount() {
  // Cabecera del paso (mismo catálogo que el grafo de pasos).
  const meta = WELCOME_STEPS.find((entry) => entry.id === 'account') ?? WELCOME_STEPS[0]

  // Cuentas del launcher (la tienda compartida la tiene viva: si ya hay una,
  // el paso lo dice en vez de volver a preguntar).
  const { selection, refreshAccounts } = useAccountStore()

  // Clase de cuenta elegida en las tarjetas.
  const formKind = ref<AccountKind>('steplauncher')

  // Las tres clases, de la recomendada a la menos usada.
  const kinds = [
    {
      id: 'steplauncher' as AccountKind,
      name: 'Oficial de StepLauncher',
      text: 'Con aspectos, capas y servidores del ecosistema. Es la que se recomienda.',
      recommended: true,
      icon: Shield,
    },
    {
      id: 'offline' as AccountKind,
      name: 'Sin conexión',
      text: 'Solo un nombre de jugador y listo. Sin contraseña ni servicios.',
      recommended: false,
      icon: User,
    },
    {
      id: 'custom' as AccountKind,
      name: 'Servidor personalizado',
      text: 'Otro Yggdrasil con su propia dirección y su propio jugador.',
      recommended: false,
      icon: Server,
    },
  ]

  // Ya hay una cuenta elegida (entonces no se pregunta).
  const hasAccount = computed<boolean>(() => selection.value !== null)
  const accountName = computed<string>(() => selection.value?.username ?? '')
  const accountServer = computed<string>(() =>
    selection.value === null ? '' : accountServerLabel(selection.value),
  )

  // Elige la clase de cuenta del formulario.
  function choose(kind: AccountKind): void {
    formKind.value = kind
  }

  // Abre el alta oficial en el navegador del sistema (nunca dentro de Wails).
  function openWebSignup(): void {
    void openExternalLink(AUTH_URL)
    notify({ type: 'info', title: 'Abriendo la web', message: 'Crea ahí tu cuenta y vuelve.' })
  }

  // Alta terminada (o cancelada): se refresca la lista compartida para que el
  // menú y la tarjeta de cuenta la vean al instante.
  function onAccountDone(): void {
    void refreshAccounts()
  }

  return {
    meta,
    kinds,
    formKind,
    authUrl: AUTH_URL,
    hasAccount,
    accountName,
    accountServer,
    choose,
    openWebSignup,
    onAccountDone,
  }
}