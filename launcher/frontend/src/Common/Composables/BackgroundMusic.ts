// Música de fondo del launcher (lee Personalization y suena en bucle).
// La pista se registra en launcher_assets.json (máximo una) y suena con un
// <audio> único en bucle; el volumen vive en personalization.backgroundMusic
// (0..1) y el deslizador de ajustes lo enseña de 0..50.
import { ref } from 'vue'
import { getPersonalization } from '@/Common/NativeWails/Appearance'
import {
  listBackgroundTracks,
  readBackgroundTrack,
} from '@/Common/NativeWails/Music'

// Reproductor único (persiste entre vistas).
// Vive en window para sobrevivir al HMR del dev: si el módulo se reevalúa,
// el elemento viejo se apaga en vez de duplicar el audio.
function takeSingletonAudio(): HTMLAudioElement | null {
  try {
    const known = (window as unknown as { __slBgMusic?: unknown }).__slBgMusic
    if (known instanceof HTMLAudioElement) {
      return known
    }
  } catch {
    // Sin window: nada que reutilizar.
  }
  return null
}

let audio: HTMLAudioElement | null = takeSingletonAudio()
// Volumen objetivo pendiente (lo usa el fade-in del bootstrap).
const pendingVolume = ref<number>(0.5)

// Guarda el reproductor único para el próximo HMR.
function keepSingletonAudio(element: HTMLAudioElement | null): void {
  try {
    ;(window as unknown as { __slBgMusic?: unknown }).__slBgMusic = element
  } catch {
    // Sin window: nada que guardar.
  }
}

// Crea el reproductor si aún no existe (bucle y sin autoplay forzado).
function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null
  }
  if (audio === null) {
    audio = new Audio()
    audio.loop = true
    audio.preload = 'auto'
    keepSingletonAudio(audio)
  }
  return audio
}

// Volumen 0..1 desde el backend (defecto 0.5).
function backendVolume(value: unknown): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0.5
  }
  return Math.min(1, Math.max(0, value))
}

// Carga y aplica la música de fondo (pausa si no hay pista o está apagada).
export async function loadBackgroundMusic(): Promise<void> {
  const player = ensureAudio()
  if (player === null) {
    return
  }
  const saved = await getPersonalization()
  const music = saved?.backgroundMusic
  const volume = backendVolume(music?.volume)
  pendingVolume.value = volume
  player.volume = volume
  if (saved === null || music?.enabled !== true) {
    player.pause()
    return
  }
  const tracks = await listBackgroundTracks()
  const first = tracks[0]
  if (first === undefined) {
    player.pause()
    return
  }
  const url = await readBackgroundTrack(first.path ?? '')
  if (url === null) {
    player.pause()
    return
  }
  if (player.src !== url) {
    player.src = url
  }
}

// Resultado de precargar la pista (sin reproducirla todavía).
export interface BackgroundMusicPreload {
  // Hay música activada y pista disponible para sonar.
  ready: boolean
  // Nombre visible de la pista (vacío si no hay).
  trackName: string
  // Volumen objetivo configurado (0..1).
  targetVolume: number
}

// Precarga la pista de fondo (sin reproducirla todavía).
export async function preloadBackgroundMusic(): Promise<BackgroundMusicPreload> {
  await loadBackgroundMusic()
  const saved = await getPersonalization().catch(() => null)
  const music = saved?.backgroundMusic
  const volume = backendVolume(music?.volume)
  pendingVolume.value = volume
  if (saved === null || music?.enabled !== true || audio === null || audio.src === '') {
    return { ready: false, trackName: '', targetVolume: volume }
  }
  const tracks = await listBackgroundTracks().catch(() => [])
  return { ready: true, trackName: tracks[0]?.name ?? '', targetVolume: volume }
}

// Reproduce la pista precargada con fundido de entrada.
export async function fadeInBackgroundMusic(durationMs = 1800): Promise<void> {
  const player = ensureAudio()
  if (player === null || player.src === '') {
    return
  }
  player.volume = 0
  try {
    await player.play()
  } catch {
    // Sin gesto del usuario el navegador bloquea el audio: queda pausado
    // hasta la próxima recarga con interacción.
    return
  }
  const target = pendingVolume.value
  const steps = 12
  const stepMs = Math.max(30, Math.round(durationMs / steps))
  for (let step = 1; step <= steps; step += 1) {
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, stepMs)
    })
    if (player.paused) {
      return
    }
    player.volume = Math.min(target, (target * step) / steps)
  }
}

// Empieza a sonar la pista cargada (tras elegirla o activar el
// interruptor: ahí sí hay gesto del usuario y el navegador lo permite).
export async function startBackgroundMusic(): Promise<void> {
  await loadBackgroundMusic()
  const player = ensureAudio()
  if (player === null || player.src === '') {
    return
  }
  try {
    await player.play()
  } catch {
    // Sin gesto válido el navegador bloquea el audio: queda pausado
    // hasta la próxima interacción.
  }
}

// Aplica el volumen en vivo (arrastre del deslizador, sin guardar).
export function previewBackgroundMusicVolume(volume01: number): void {
  const player = ensureAudio()
  if (player === null) {
    return
  }
  player.volume = Math.min(1, Math.max(0, volume01))
}

// Recarga la música de fondo (tras elegir, quitar o reescanear).
export function refreshBackgroundMusic(): void {
  void loadBackgroundMusic()
}

// Silencia el launcher mientras corre un juego (modo reposo). No se destruye
// el reproductor: al volver solo hay que reanudarlo en la misma posición.
export function pauseBackgroundMusic(): void {
  const player = takeSingletonAudio()
  if (player !== null) player.pause()
}

// Devuelve la música al launcher al cerrar la sesión de juego.
export async function resumeBackgroundMusic(): Promise<void> {
  const player = takeSingletonAudio()
  if (player === null || player.src === '') {
    return
  }
  player.volume = pendingVolume.value
  try {
    await player.play()
  } catch {
    // Sin gesto válido el navegador puede bloquear la reanudación; la
    // próxima interacción del usuario la recupera.
  }
}
