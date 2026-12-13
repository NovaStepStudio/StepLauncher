// Extracción de un color predominante a partir de la URL de una imagen.
// Se usa, por ejemplo, para tintar las tarjetas del navegador de mods con un
// color suave derivado del icono del proyecto (nunca un color puro: se reduce
// la saturación y se aclara para que no rije el contraste del texto).
// Identificadores en inglés; comentarios y textos en español.
import { onBeforeUnmount, ref, watch } from 'vue'

// Convierte un canal RGB (0-255) a hex de dos dígitos.
function channelToHex(value: number): string {
  return Math.round(value).toString(16).padStart(2, '0')
}

// Mezcla un color RGB con blanco en la proporción indicada (0-1).
function softenColor(r: number, g: number, b: number, amount: number): string {
  const mixedR = r + (255 - r) * amount
  const mixedG = g + (255 - g) * amount
  const mixedB = b + (255 - b) * amount
  return `#${channelToHex(mixedR)}${channelToHex(mixedG)}${channelToHex(mixedB)}`
}

// Reduce levemente la saturación de un RGB ( mezcla con gris ).
function desaturate(r: number, g: number, b: number, amount: number): number[] {
  const gray = (r + g + b) / 3
  return [
    r + (gray - r) * amount,
    g + (gray - g) * amount,
    b + (gray - b) * amount,
  ].map((value) => Math.round(value))
}

// Extrae un color predominante de la imagen de la URL indicada.
// Devuelve null si no se pudo cargar o si la imagen está vacía.
export async function extractDominantColor(src: string): Promise<string | null> {
  const url = src.trim()
  if (url === '') return null

  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.onload = () => {
      try {
        // Muestreo a baja resolución: suficiente para un color medio.
        const sampleSize = 48
        const canvas = document.createElement('canvas')
        canvas.width = sampleSize
        canvas.height = sampleSize
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (context === null) {
          resolve(null)
          return
        }

        context.drawImage(image, 0, 0, sampleSize, sampleSize)
        const pixels = context.getImageData(0, 0, sampleSize, sampleSize).data

        let r = 0
        let g = 0
        let b = 0
        let weight = 0
        for (let index = 0; index < pixels.length; index += 4) {
          const alpha = pixels[index + 3]
          if (alpha < 125) continue
          const red = pixels[index]
          const green = pixels[index + 1]
          const blue = pixels[index + 2]
          // Ignora pixeles casi negros o casi blancos: no aportan carácter.
          const luminance = (red + green + blue) / 3
          if (luminance < 12 || luminance > 245) continue
          r += red
          g += green
          b += blue
          weight += 1
        }

        if (weight === 0) {
          resolve(null)
          return
        }
        const baseR = r / weight
        const baseG = g / weight
        const baseB = b / weight

        // Se reduce la saturación un 40 % y se aclara un 35 % para dejarlo liviano.
        const [softR, softG, softB] = desaturate(baseR, baseG, baseB, 0)
        resolve(softenColor(softR, softG, softB, 0.35))
      } catch {
        resolve(null)
      }
    }
    image.onerror = () => resolve(null)
    image.src = url
  })
}

// Composable de estado reactivo para una URL de imagen.
export function useDominantColor(source: () => string) {
  const color = ref<string | null>(null)
  const loading = ref<boolean>(false)
  let token = 0

  async function run(): Promise<void> {
    const url = source().trim()
    if (url === '') {
      color.value = null
      loading.value = false
      return
    }
    token += 1
    const currentToken = token
    loading.value = true
    const result = await extractDominantColor(url)
    if (currentToken !== token) return
    color.value = result
    loading.value = false
  }

  watch(source, () => {
    void run()
  }, { immediate: true })

  onBeforeUnmount(() => {
    token += 1
  })

  return { color, loading }
}
