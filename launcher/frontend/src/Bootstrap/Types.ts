// Tipos del dominio Bootstrap.
// Pantalla intermedia de arranque: intro animada + carga real con feedback.
// Identificadores en inglés; textos visibles en español (van en el composable).
export interface BootstrapReelCell {
  // Letra final de la palabra (siempre visible al terminar).
  target: string
  // Tira vertical de glifos (aleatorios + la final al fondo).
  strip: string[]
  // Retardo antes de girar (efecto casino escalonado).
  delayMs: number
  // Duración del giro de esta columna.
  spinMs: number
}

// Fase visible del bootstrap (intro, carga, aplicado real y salida).
export type BootstrapPhase = 'intro' | 'loading' | 'applying' | 'leaving'
