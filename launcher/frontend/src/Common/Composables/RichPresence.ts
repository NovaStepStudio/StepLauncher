// Estado en Discord (Rich Presence) para la navegación del launcher.
// Estado compartido a nivel de módulo (como los atajos): quien abre algo avisa
// de la sección y, si dentro hay un elemento concreto (una noticia, una
// instancia), también de cuál. El backend traduce las claves al texto que ve el
// jugador ("Viendo las Noticias", "Visualizando All The Mods 9"…): los textos NO
// viven en el frontend. Si hay una partida en marcha, el backend conserva el
// estado del juego y solo guarda la sección para cuando termine.
// Identificadores en inglés; comentarios y textos en español.
import { setRichPresenceSection, type RichPresenceSection } from '@/Common/NativeWails/Index'
import { isAndroid } from './Platform'

// Reexportada para que quien navega importe solo de aquí.
export type { RichPresenceSection }

// Último aviso enviado (sección + elemento), para no repetirlo.
let currentSection: RichPresenceSection = 'menu'
let currentTarget = ''

// Refleja en la presencia la sección abierta y el elemento que haya dentro
// (target vacío si la sección no tiene uno). Repetir el mismo par no avisa otra
// vez: el backend ya lo tiene.
export function setPresenceSection(section: RichPresenceSection, target = ''): void {
  // Android no tiene cliente de Discord: ni se guarda el estado ni se avisa.
  if (isAndroid) {
    return
  }
  const clean = target.trim()
  if (currentSection === section && currentTarget === clean) {
    return
  }
  currentSection = section
  currentTarget = clean
  void setRichPresenceSection(section, clean)
}

// Vuelve al estado de interfaz base (menú principal). Se usa al cerrar panels
// y overlays para que la presencia no se quede en lo que ya no está abierto.
export function resetPresenceSection(): void {
  setPresenceSection('menu')
}
