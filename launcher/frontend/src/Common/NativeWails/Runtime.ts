// Puente del runtime desactivado (sin eventos de Wails).
// Antes reexportaba Events de @wailsio/runtime: ahora es un objeto local
// sin operaciones para que la UI compile sin comunicación con el backend.
export const Events = {
  On(_event: string, _callback: (...args: unknown[]) => void): void {},
  Emit(_event: string, ..._args: unknown[]): void {},
  Off(_event: string): void {},
}
