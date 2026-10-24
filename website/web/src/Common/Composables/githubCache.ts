// ============================================================================
// Caché local con TTL para respuestas de GitHub y del worker propio.
// Guarda en localStorage para no golpear el rate limit de GitHub
// (60 req/hora sin token) y mostrar la última versión al instante en
// los badges. Si el almacenamiento falla, se sigue con red sin romper.
// ============================================================================

export const GITHUB_CACHE_TTL_MS = 15 * 60 * 1000;

interface EntradaCache<T> {
    guardado: number;
    datos: T;
}

export function leerCache<T>(clave: string, ttlMs: number = GITHUB_CACHE_TTL_MS): T | null {
    try {
        const crudo = localStorage.getItem(clave);
        if (!crudo) return null;
        const entrada = JSON.parse(crudo) as EntradaCache<T>;
        if (!entrada || typeof entrada.guardado !== 'number') return null;
        if (Date.now() - entrada.guardado > ttlMs) {
            localStorage.removeItem(clave);
            return null;
        }
        return entrada.datos;
    } catch {
        return null;
    }
}

export function guardarCache(clave: string, datos: unknown): void {
    try {
        const entrada: EntradaCache<unknown> = { guardado: Date.now(), datos };
        localStorage.setItem(clave, JSON.stringify(entrada));
    } catch {
        // Almacenamiento lleno o bloqueado: se ignora, la app sigue con red.
    }
}
