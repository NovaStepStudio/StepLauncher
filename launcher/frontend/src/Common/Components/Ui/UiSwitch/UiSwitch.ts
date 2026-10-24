// Lógica del interruptor de la librería Ui (checkbox / switch).

// Props del interruptor.
export interface UiSwitchProps {
  modelValue: boolean
  label?: string
  disabled?: boolean
}

// Crea el manejador del interruptor (v-model).
export function useUiSwitch(
  props: UiSwitchProps,
  emit: (event: 'update:modelValue', value: boolean) => void,
) {
  // Invierte el valor al pulsar.
  function toggle(): void {
    if (props.disabled) {
      return
    }
    emit('update:modelValue', !props.modelValue)
  }

  return { toggle }
}
