// Lógica de la intro del bootstrap: palabra STEPLAUNCHER con efecto casino.
// A veces arranca mostrando un nombre falso del diccionario y tras una
// pausa las tiras giran hasta escribir STEPLAUNCHER; otras veces arranca
// con caracteres al azar. Cada letra vive en su bloque con overflow hidden
// y su tira baja girando hasta aterrizar en la letra final.
import { onMounted, ref } from 'vue'
import type { BootstrapReelCell } from '../../Types'

// Palabra final de la intro (12 bloques, uno por letra).
const TARGET_WORD = 'STEPLAUNCHER'
// Nombres falsos para la broma inicial (se ajustan a 12 letras).
const DECOY_WORDS = [
  'CUBICLAUNCHER',
  'ENDERLAUNCH',
  'TROLLAUNCHER',
  'NETHERLAUNCH',
  'ZOMBIELAUNCH',
  'LAVALAUNCHER',
]
// Pausa mostrando el texto inicial antes de empezar a escribir.
const OPENING_HOLD_MS = 800
// Letras para el giro (solo mayúsculas del abecedario).
const REEL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
// Altura de cada glifo (debe coincidir con BootstrapIntro.scss).
const GLYPH_HEIGHT = 76
// Giro base + extra por columna (las últimas giran más, efecto casino).
// Tiempos largos con frenada exponencial para que se sienta suave.
const BASE_SPIN_MS = 1500
const STAGGER_MS = 110
const BASE_STRIP_LENGTH = 20
// Pausa con el nombre completo iluminado antes de empezar a cargar.
const COMPLETE_HOLD_MS = 1500

// Letra aleatoria del abecedario.
function randomGlyph(): string {
  const index = Math.floor(Math.random() * REEL_ALPHABET.length)
  return REEL_ALPHABET[index] ?? 'A'
}

// Tira un número: si sale 1 elige un nombre falso del diccionario,
// si sale otro la intro arranca con caracteres al azar.
function rollDecoy(): string | null {
  const roll = 1 + Math.floor(Math.random() * 2)
  if (roll !== 1) {
    return null
  }
  return DECOY_WORDS[Math.floor(Math.random() * DECOY_WORDS.length)] ?? null
}

// Letra inicial de una columna: del nombre falso (ajustado a 12) o al azar.
function openingGlyph(decoy: string | null, column: number): string {
  if (decoy !== null) {
    const clean = decoy.toUpperCase().replace(/[^A-Z]/g, '')
    const letter = clean[column]
    if (letter !== undefined && letter !== '') {
      return letter
    }
  }
  return randomGlyph()
}

// Arma las tiras: texto inicial + aleatorias + la final al fondo
// (las últimas columnas, más largas).
function buildCells(decoy: string | null): BootstrapReelCell[] {
  return TARGET_WORD.split('').map((target, column) => {
    const strip: string[] = [openingGlyph(decoy, column)]
    const length = BASE_STRIP_LENGTH + column * 2
    for (let i = 0; i < length; i++) {
      strip.push(randomGlyph())
    }
    strip.push(target)
    return {
      target,
      strip,
      delayMs: column * STAGGER_MS,
      spinMs: BASE_SPIN_MS + column * STAGGER_MS,
    }
  })
}

// Crea el estado de la intro. Emite finished 1500 ms después de que el
// nombre quede completo e iluminado (ahí el bootstrap empieza a cargar).
export function useBootstrapIntro(emitFinished: () => void) {
  // Nombre falso sorteado (nulo = arranca con caracteres al azar).
  const decoy = rollDecoy()
  // Columnas de la palabra (tiras con su retardo y duración).
  const cells = ref<BootstrapReelCell[]>(buildCells(decoy))
  // Dirección aleatoria por columna: unas tiras bajan y otras suben.
  const reversed: boolean[] = cells.value.map(() => Math.random() < 0.5)
  // Las invertidas llevan el objetivo arriba y arrancan abajo del todo.
  cells.value.forEach((cell, column) => {
    if (reversed[column] !== true) {
      return
    }
    const opening = cell.strip[0] ?? cell.target
    const middle = cell.strip.slice(1, -1)
    cell.strip = [cell.target, ...middle, opening]
  })
  // Desplazamiento vertical: las normales arrancan arriba y las
  // invertidas abajo del todo (0 = arriba del todo).
  const offsets = ref<number[]>(
    cells.value.map((cell, column) =>
      reversed[column] === true ? -(cell.strip.length - 1) * GLYPH_HEIGHT : 0,
    ),
  )
  // Tira ya aterrizada (desactiva su transición para fijarla).
  const landed = ref<boolean[]>(cells.value.map(() => false))
  // Nombre completo: ilumina las letras y revela el logo de fondo.
  const complete = ref<boolean>(false)

  // Duración total de la intro (pausa inicial + última columna + aterrizaje).
  const last = cells.value[cells.value.length - 1]
  const totalMs = OPENING_HOLD_MS + (last?.delayMs ?? 0) + (last?.spinMs ?? 0) + 120

  // Coloca el objetivo al fondo en las invertidas para que el color
  // final caiga en la letra visible (se aplica sin transición al aterrizar).
  function settleReversedStrip(column: number): void {
    if (reversed[column] !== true || landed.value[column] === true) {
      return
    }
    const cell = cells.value[column]
    if (cell === undefined) {
      return
    }
    const opening = cell.strip[0] ?? cell.target
    const middle = cell.strip.slice(1, -1)
    cell.strip = [...middle, opening, cell.target]
    offsets.value[column] = -(cell.strip.length - 1) * GLYPH_HEIGHT
  }

  // Comprueba si las animaciones globales están apagadas.
  function animationsOff(): boolean {
    try {
      return document.documentElement.dataset['anim'] === 'off'
    } catch {
      return false
    }
  }

  onMounted(() => {
    // Sin animaciones: letras finales al instante y aviso casi inmediato.
    if (animationsOff()) {
      cells.value.forEach((_, column) => {
        settleReversedStrip(column)
        const settled = cells.value[column]
        if (settled !== undefined) {
          offsets.value[column] = -(settled.strip.length - 1) * GLYPH_HEIGHT
        }
      })
      landed.value = cells.value.map(() => true)
      complete.value = true
      window.setTimeout(() => emitFinished(), 120)
      return
    }
    // Tras la pausa arranca cada tira en su retardo: baja hasta la letra final.
    for (let column = 0; column < cells.value.length; column++) {
      const cell = cells.value[column]
      if (cell === undefined) {
        continue
      }
      const finalOffset =
        reversed[column] === true ? 0 : -(cell.strip.length - 1) * GLYPH_HEIGHT
      window.setTimeout(() => {
        offsets.value[column] = finalOffset
      }, OPENING_HOLD_MS + cell.delayMs + 60)
      window.setTimeout(() => {
        settleReversedStrip(column)
        landed.value[column] = true
      }, OPENING_HOLD_MS + cell.delayMs + 60 + cell.spinMs)
    }
    // Al completar el nombre se ilumina todo y sale el logo de fondo;
    // tras la pausa empieza la carga real del launcher.
    window.setTimeout(() => {
      complete.value = true
    }, totalMs)
    window.setTimeout(() => emitFinished(), totalMs + COMPLETE_HOLD_MS)
  })

  return { cells, offsets, landed, complete, glyphHeight: GLYPH_HEIGHT }
}
