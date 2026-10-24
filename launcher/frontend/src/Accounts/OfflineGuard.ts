// Aviso de cuenta online sin conexión.
// El launcher sigue funcionando como puede (no se bloquea nada), pero si la
// cuenta elegida es online (Yggdrasil) y no hay red, su sesión no vale: los
// servidores, las skins y el propio login fallarán. Aquí solo se avisa una vez
// por corte para que el usuario decida cambiar a una cuenta Offline.
// Identificadores en inglés; comentarios y textos visibles en español.
import { watch } from 'vue'
import { isOffline } from '@/Common/Composables/Connectivity'
import { notify } from '@/Common/Components/Ui/Index'
import { useAccountStore } from './Store'
import { accountServerLabel } from './Types'

// Ya se avisó en este corte (no repetir el aviso en cada sondeo).
let warned = false
// El vigilante ya está armado (una sola vez para toda la app).
let armed = false

// Avisa una vez mientras siga el corte; al volver la red se rearma para el
// siguiente (el usuario puede volver a quedarse sin ella).
export function startOfflineAccountGuard(): void {
  if (armed) {
    return
  }
  armed = true
  const { selection } = useAccountStore()
  watch(
    [isOffline, selection],
    ([offline, account]) => {
      if (!offline) {
        warned = false
        return
      }
      // Sin cuenta online elegida no hay nada que avisar (las offline son
      // justamente las que funcionan sin red).
      if (warned || account === null || account.type !== 'authlib') {
        return
      }
      warned = true
      notify({
        type: 'warning',
        title: 'Sin conexión y con cuenta online',
        message: `${account.username} es una cuenta ${accountServerLabel(account)} y ahora no hay internet: te darán problemas el juego en línea, las skins y la sesión. Si quieres jugar sin conexión, cambia a una cuenta Offline desde Cuentas.`,
      })
    },
    { immediate: true },
  )
}