// Dominio NativeWails: invoca al backend con respaldo para el dev en
// navegador. Si hay backend (launcher real) devuelve su dato; sin él
// (navegador o fallo) devuelve el respaldo sin romper la UI.
// Se conserva la firma para no romper importadores residuales.
export async function tryNative<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn()
  } catch {
    return fallback
  }
}
