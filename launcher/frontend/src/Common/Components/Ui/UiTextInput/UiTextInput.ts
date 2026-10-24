// Lógica del campo de texto de la librería Ui.
// Los secretos traen su propio mostrar/ocultar (el nativo del WebView se
// esconde en el scss para que no duplique el icono).
import { ref } from 'vue'

// Props del campo de texto.
export interface UiTextInputProps {
  modelValue: string
  label?: string
  placeholder?: string
  hint?: string
  secret?: boolean
  disabled?: boolean
}

// Crea el manejador de entrada (v-model + confirmación al terminar).
export function useUiTextInput(emit: {
  (event: 'update:modelValue', value: string): void
  (event: 'change', value: string): void
}) {
  // Secreto visible o tapado (solo vale en campos secretos).
  const showSecret = ref<boolean>(false)

  // Propaga el texto al padre.
  function onInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    emit('update:modelValue', target?.value ?? '')
  }

  // Confirma el texto al salir o pulsar Enter (el padre guarda ahí).
  function onChange(event: Event): void {
    const target = event.target as HTMLInputElement | null
    emit('change', target?.value ?? '')
  }

  // Muestra u oculta el secreto.
  function toggleSecret(): void {
    showSecret.value = !showSecret.value
  }

  return { onInput, onChange, showSecret, toggleSecret }
}
