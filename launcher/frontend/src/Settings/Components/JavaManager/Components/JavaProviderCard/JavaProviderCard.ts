// Lógica de la tarjeta de proveedor de Java.
// Muestra el logo del proveedor (o su monograma si no tiene), su nombre y su
// descripción. Elegirla recarga las compilaciones del proveedor.
import { computed } from 'vue'
import type { JavaProviderInfo } from '@/Common/NativeWails/Index'
import { providerLogo, providerMonogram } from '../../Logos'

// Props de la tarjeta de proveedor.
export interface JavaProviderCardProps {
  // Proveedor que muestra la tarjeta.
  provider: JavaProviderInfo
  // Si la tarjeta es la del proveedor elegido.
  selected: boolean
}

// Emits de la tarjeta de proveedor.
export interface JavaProviderCardEmits {
  // El usuario elige este proveedor.
  (event: 'pick', provider: JavaProviderInfo): void
}

// Crea el estado de la tarjeta de proveedor.
export function useJavaProviderCard(
  props: JavaProviderCardProps,
  emit: JavaProviderCardEmits,
) {
  // Logo del proveedor (vacío si no tiene).
  const logo = computed<string>(() => providerLogo(props.provider.logo))

  // Inicial para el marcador cuando no hay logo.
  const monogram = computed<string>(() => providerMonogram(props.provider.label))

  // Elige el proveedor.
  function onPick(): void {
    emit('pick', props.provider)
  }

  return { logo, monogram, onPick }
}
