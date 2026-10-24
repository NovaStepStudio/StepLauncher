// Botón de cuenta del menú: avatar y nombre del jugador, en vez de icono y
// etiqueta fija (la tarjeta de cuenta antigua ya no existe como isla aparte).
// Solo hay uno: el layout garantiza que un botón vive en una sola barra.
import { computed } from 'vue'
import { useAccountStore } from '@/Accounts/Store'

// Datos vivos del botón de cuenta para el Sidebar y el Dock.
export function useAccountMenuItem() {
  const { selection, avatarFor } = useAccountStore()

  // Avatar del jugador elegido (vacío si aún no se ha resuelto: se pinta el
  // icono de usuario de fábrica).
  const avatar = computed<string>(() => {
    const current = selection.value
    return current !== null ? avatarFor(current.id) : ''
  })

  // Nombre visible: el jugador elegido o la etiqueta de fábrica.
  const name = computed<string>(() => {
    const current = selection.value?.username.trim() ?? ''
    return current !== '' ? current : 'Cuenta'
  })

  // Nombre accesible: dice qué hace el botón, no solo quién es el jugador.
  const aria = computed<string>(() =>
    name.value === 'Cuenta' ? 'Abrir cuentas' : `Abrir cuentas de ${name.value}`,
  )

  return { avatar, name, aria }
}