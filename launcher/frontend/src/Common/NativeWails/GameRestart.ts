// Retoma la partida anotada antes de reiniciar la app (Android: una JVM por
// proceso). Es el otro extremo de `restartForNewGame`: cuando el proceso ya
// creó una JVM, el frontend anota la partida y reinicia; al volver, este
// módulo decide si era una versión suelta o una instancia y la lanza.
// Identificadores en inglés; comentarios en español.
import { launchVersion, takePendingGameLaunch } from './Game'
import { launchGameInstance } from './Instance'

export async function resumePendingGame(): Promise<void> {
  const pending = await takePendingGameLaunch()
  if (pending === null || pending.value === '') return
  if (pending.kind === 'instance') {
    void launchGameInstance(pending.value)
    return
  }
  void launchVersion(pending.value)
}
