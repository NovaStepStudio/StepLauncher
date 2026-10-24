// Puente de diálogos nativos con el runtime de Wails.
// Usa el objeto Dialog del runtime (@wailsio/runtime): no pasa por los
// bindings generados, así que no necesita regenerar nada. Sin backend
// (navegador o cancelación) devuelve nulo sin romper la UI.
// Identificadores en inglés; comentarios en español.
import { Dialogs } from '@wailsio/runtime'
import { tryNative } from './Calls'

// Elige el .jar del JavaAgent personalizado con el explorador del sistema
// (nulo si se cancela o no hay backend).
export function pickJavaAgentFile(): Promise<string | null> {
  return tryNative(async () => {
    const picked = await Dialogs.OpenFile({
      Title: 'Elegir JavaAgent (.jar)',
      Filters: [{ DisplayName: 'JavaAgent (*.jar)', Pattern: '*.jar' }],
      AllowsOtherFiletypes: true,
    })
    const path = (Array.isArray(picked) ? (picked[0] ?? '') : (picked ?? '')).trim()
    return path !== '' ? path : null
  }, null)
}

// Elige el ejecutable de Java propio de un perfil con el explorador del
// sistema (nulo si se cancela o no hay backend). Vale java.exe en Windows
// y el binario sin extensión en Linux/macOS (por eso se permiten otros).
export function pickJavaExecutable(): Promise<string | null> {
  return tryNative(async () => {
    const picked = await Dialogs.OpenFile({
      Title: 'Elegir ejecutable de Java',
      Filters: [{ DisplayName: 'Java (java.exe)', Pattern: '*.exe' }],
      AllowsOtherFiletypes: true,
    })
    const path = (Array.isArray(picked) ? (picked[0] ?? '') : (picked ?? '')).trim()
    return path !== '' ? path : null
  }, null)
}

// Elige la imagen del icono personalizado de un perfil con el explorador
// del sistema (nulo si se cancela o no hay backend).
export function pickProfileIconFile(): Promise<string | null> {
  return tryNative(async () => {
    const picked = await Dialogs.OpenFile({
      Title: 'Elegir icono del perfil',
      Filters: [{ DisplayName: 'Imágenes', Pattern: '*.png;*.jpg;*.jpeg;*.webp;*.gif;*.bmp' }],
      AllowsOtherFiletypes: true,
    })
    const path = (Array.isArray(picked) ? (picked[0] ?? '') : (picked ?? '')).trim()
    return path !== '' ? path : null
  }, null)
}

// Elige la carpeta de juego propia de un perfil con el explorador del
// sistema (nulo si se cancela o no hay backend).
export function pickGameDirectory(): Promise<string | null> {
  return tryNative(async () => {
    const picked = await Dialogs.OpenFile({
      Title: 'Elegir carpeta de juego',
      CanChooseDirectories: true,
      CanChooseFiles: false,
      CanCreateDirectories: true,
    })
    const path = (Array.isArray(picked) ? (picked[0] ?? '') : (picked ?? '')).trim()
    return path !== '' ? path : null
  }, null)
}
