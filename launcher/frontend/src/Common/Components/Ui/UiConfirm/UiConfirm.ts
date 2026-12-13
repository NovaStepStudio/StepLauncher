// Confirmaciones del launcher: nada de window.confirm (diálogo del navegador).
// Estado compartido resuelto como Promise; el host se monta una sola vez en
// App.vue y responde al botón elegido o a Escape (equivale a Cancelar).
import { ref } from 'vue'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

interface PendingConfirm {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  danger: boolean
  resolve: (accepted: boolean) => void
}

const pending = ref<PendingConfirm | null>(null)

// Cierra la confirmación actual con un valor y libera al que awaiting.
function settle(accepted: boolean): void {
  const current = pending.value
  if (current === null) return
  pending.value = null
  current.resolve(accepted)
}

// Pide confirmación con el modal propio: true = aceptar, false = cancelar.
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  settle(false)
  return new Promise<boolean>((resolve) => {
    pending.value = {
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel ?? 'Aceptar',
      cancelLabel: options.cancelLabel ?? 'Cancelar',
      danger: options.danger ?? false,
      resolve,
    }
  })
}

export function cancelConfirm(): void {
  settle(false)
}

export function acceptConfirm(): void {
  settle(true)
}

// Expone el estado al host (un solo modal mount en toda la app).
export function useUiConfirm() {
  return { pending, cancelConfirm, acceptConfirm }
}
