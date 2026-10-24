// Análisis del informe para humanos (solo interfaz, sin backend).
// Extrae la causa probable de los logs y sugiere qué hacer, en español.
// Identificadores en inglés.
import type { CrashReport } from './Types'

// Causa extraída (título + líneas clave del error).
export interface CrashCause {
  title: string
  lines: string[]
}

// Líneas de un texto (sin vacías ni espacios de cola).
function cleanLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .filter((line) => line.trim() !== '')
}

// Ruido del volcado JVM (listas de DLL): no dice nada del error.
function isNoiseLine(line: string): boolean {
  return /microsoft corporation|winbuild|\.dll\b/i.test(line)
}

// Recorta un texto a lo esencial.
function shortText(text: string, limit: number): string {
  const clean = text.trim().replace(/\s+/g, ' ')
  return clean.length > limit ? `${clean.slice(0, limit)}…` : clean
}

// Extrae la causa probable (excepción con su pila, error fatal, OOM…).
// Si no hay patrón conocido, devuelve la cola útil de la salida.
export function analyzeCause(report: CrashReport): CrashCause {
  const lines = [...cleanLines(report.crashLog), ...cleanLines(report.gameOutput)]
  // 1. Excepción de Java con su pila y sus causas encadenadas.
  for (let i = 0; i < lines.length; i++) {
    const match = /Exception in thread "([^"]+)"\s+([\w.$]+)(?::\s*(.*))?/.exec(lines[i]!)
    if (match === null || isNoiseLine(lines[i]!)) {
      continue
    }
    const fullClass = match[2] ?? ''
    const short = fullClass.split('.').pop() ?? fullClass
    const message = shortText(match[3] ?? '', 140)
    const taken: string[] = [lines[i]!.trim()]
    for (let j = i + 1; j < lines.length && taken.length < 9; j++) {
      const line = lines[j]!.trim()
      if (/^(at\s|Caused by:|\.\.\. \d+ more)/.test(line)) {
        taken.push(line)
      } else if (taken.length > 1) {
        break
      }
    }
    return { title: message !== '' ? `${short}: ${message}` : short, lines: taken }
  }
  // 2. Fallo grave de la máquina virtual.
  for (let i = 0; i < lines.length; i++) {
    if (!/A fatal error has been detected/.test(lines[i]!)) {
      continue
    }
    const taken: string[] = [lines[i]!.trim()]
    for (let j = i + 1; j < lines.length && taken.length < 5; j++) {
      const line = lines[j]!.trim()
      if (/SIGSEGV|EXCEPTION_|Problematic frame:|Current thread|Java frames:/.test(line)) {
        taken.push(line)
      }
    }
    return { title: 'Fallo grave de la máquina virtual Java', lines: taken }
  }
  // 3. Java que ni arranca.
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim()
    if (/Could not create the Java Virtual Machine/.test(line)) {
      const taken: string[] = [line]
      const next = lines[i + 1]?.trim() ?? ''
      if (next !== '') {
        taken.push(next)
      }
      return { title: 'No se pudo arrancar Java', lines: taken }
    }
    if (/Could not find or load main class/.test(line)) {
      return { title: 'Clase principal perdida (instalación rota)', lines: [line] }
    }
  }
  // 4. Sin memoria.
  const oom = lines.filter((line) => /OutOfMemoryError|Java heap space|GC overhead limit exceeded|Metaspace/i.test(line))
  if (oom.length > 0) {
    return { title: 'Sin memoria', lines: oom.slice(0, 3) }
  }
  // 5. Fallo gráfico (típico en versiones viejas).
  const gl = lines.filter((line) => /Pixel format not accelerated|Couldn't set pixel format|GLFW error/i.test(line))
  if (gl.length > 0) {
    return { title: 'Fallo gráfico (OpenGL)', lines: gl.slice(0, 3) }
  }
  // 6. Cola útil de la salida (sin ruido de DLL).
  const tail = lines.filter((line) => !isNoiseLine(line)).slice(-8)
  if (tail.length > 0) {
    return { title: 'Últimas líneas antes del cierre', lines: tail }
  }
  return { title: '', lines: [] }
}

// ¿Lleva mods la versión? (Forge, Fabric y compañía en el id).
function isModded(version: string): boolean {
  return /forge|fabric|neoforge|quilt|liteloader|modloader/i.test(version)
}

// Consejo según la categoría y el motivo (vacío si no hay nada que decir).
export function adviceFor(report: CrashReport): string {
  const category = report.category.trim()
  const reason = report.reason.trim()
  if (
    category === 'oom' ||
    category === 'oom_or_killed' ||
    /oom|memory|heap|metaspace|gc_overhead|killed_or_oom/i.test(reason)
  ) {
    return 'Dale más RAM en Ajustes > Juego > Rendimiento y cierra programas pesados antes de jugar.'
  }
  if (category === 'java_vm_crash' || category === 'jvm_launch') {
    return 'Prueba otro Java en Ajustes > Juego > Java (el oficial de Mojang es el más seguro) y actualiza los drivers de la gráfica.'
  }
  if (category === 'early_crash') {
    return 'Falla al arrancar: revisa el Java y quita argumentos raros en Ajustes > Juego.'
  }
  if (category === 'version_error') {
    return 'Reinstala la versión desde Descargas.'
  }
  if (category === 'watchdog') {
    return 'El juego se colgó: prueba sin mods o con más memoria.'
  }
  if (isModded(report.version) && (category === 'game_crash' || category === 'game_error')) {
    return 'Llevas mods: quita los últimos que pusiste y prueba de nuevo.'
  }
  if (category === 'game_crash') {
    return 'Mira la pestaña Últimos logs: la causa suele estar en las primeras líneas del error.'
  }
  return 'Si se repite, pregunta en la comunidad copiando este informe.'
}
