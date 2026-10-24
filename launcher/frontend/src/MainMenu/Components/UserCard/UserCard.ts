// Lógica de la tarjeta de cuenta (elemento propio, reutilizable).
// Enseña la cuenta elegida en vivo (la tienda se recarga al tocar cuentas);
// sin cuentas vale el invitado de siempre. El .vue solo la cablea.
import { computed } from 'vue'
import User from '@animated-color-icons/lucide-vue/User.vue'
import { useAccountStore } from '@/Accounts/Store'
import { accountServerLabel } from '@/Accounts/Types'

// Crea el estado de la tarjeta de cuenta.
export function useUserCard() {
  const { selection, avatarFor } = useAccountStore()

  // Nombre visible (el jugador elegido o el invitado).
  const displayName = computed<string>(() => selection.value?.username ?? 'Jugador')
  // Estado visible (clase de cuenta o sin conexión si no hay ninguna).
  const status = computed<string>(() => {
    const current = selection.value
    if (current === null) {
      return 'Sin conexión'
    }
    if (current.type !== 'authlib') {
      return 'Offline'
    }
    const server = accountServerLabel(current)
    return current.sessionValid ? server : `${server} · renovar sesión`
  })

  // Cabeza de la elegida (vacío = icono genérico).
  const avatarUrl = computed<string>(() => {
    const id = selection.value?.id ?? ''
    return id === '' ? '' : avatarFor(id)
  })

  return { displayName, status, avatarUrl, UserIcon: User }
}
