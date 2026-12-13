// Logos de los proveedores de Java. El backend envía la clave del logo en
// el campo "logo" del proveedor (vacío si ese proveedor no tiene): aquí se
// busca su imagen. Si no hay logo se dibuja el monograma del proveedor.
import adoptiumLogo from '../../../../assets/logos/adoptium.svg'
import zuluLogo from '../../../../assets/logos/zulu.svg'
import mojangLogo from '../../../../assets/logos/mojang.svg'

// Logos disponibles por clave de proveedor.
const JAVA_PROVIDER_LOGOS: Record<string, string> = {
  adoptium: adoptiumLogo,
  zulu: zuluLogo,
  mojang: mojangLogo,
}

// Logo de un proveedor (cadena vacía si no tiene logo propio).
export function providerLogo(key: string): string {
  return JAVA_PROVIDER_LOGOS[(key ?? '').trim().toLowerCase()] ?? ''
}

// Inicial del proveedor para el marcador sin logo.
export function providerMonogram(label: string): string {
  const initial = (label ?? '').trim().charAt(0)
  return initial === '' ? '?' : initial.toUpperCase()
}
