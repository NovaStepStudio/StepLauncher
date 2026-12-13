// Cliente HTTP de la API de StepLauncher (api/), versión v1.
// Base desde `VITE_API_BASE_URL`; sin definir, la API LOCAL (localhost:8787):
// la web en local nunca habla con el Worker de producción. La URL pública
// solo se usa en el build de producción, definiendo la variable ahí.
// La API responde con sobre único: { success, data } o { success, error }.
// Solo cuenta: registro, login, sesiones, perfil y avatar (nada más).
// Errores visibles genéricos en español; sin internals (ni URLs ni tokens en UI).

function leerBase(): string {
    const cruda = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return cruda || 'http://localhost:8787';
}

export const API_BASE = leerBase();

export interface ApiSession {
    accessToken: string;
    refreshToken: string;
    expiresAt: number | null;
    tokenType: 'bearer';
}

export interface AuthUser {
    id: string;
    email: string | null;
    username: string | null;
}

export interface AuthPayload {
    user: AuthUser;
    session: ApiSession;
}

export interface Profile {
    id: string;
    email: string | null;
    username: string | null;
    // Sin avatar propio: null (la web muestra el avatar de la skin por defecto).
    avatarUrl: string | null;
    skinUrl: string | null;
    capeUrl: string | null;
    // Modelo de brazos de la skin: 'classic' (Steve) o 'slim' (Alex).
    skinModel?: 'classic' | 'slim' | null;
    bio: string | null;
    // Actividad del launcher: solo las escribe Yggdrasil (lectura en la web).
    lastLauncherAt: string | null;
    lastLauncherVersion: string | null;
    lastMcVersion: string | null;
    launcherOnline: boolean;
    mcUuid: string | null;
    createdAt: string | null;
    lastSessionAt: string | null;
}

export class ApiError extends Error {
    readonly code: string;
    readonly status: number;

    constructor(code: string, message: string, status: number) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.status = status;
    }
}

// Mensajes visibles por código estable de la API. Los códigos conocidos se
// traducen acá (voz de la web); el resto usa el mensaje del servidor, que la
// API ya emite genérico y seguro, o el texto de respaldo.
function mensajePara(code: string, mensajeServidor?: string): string {
    switch (code) {
        case 'username_taken': return 'Ese nombre de usuario ya está en uso.';
        case 'email_taken': return 'Ese correo ya está registrado.';
        case 'weak_password': return 'Elegí una contraseña de al menos 8 caracteres.';
        case 'invalid_credentials': return 'Credenciales inválidas. Revisá tus datos e intentá de nuevo.';
        case 'invalid_refresh': return 'Tu sesión expiró. Iniciá sesión de nuevo.';
        case 'file_too_large': return 'El archivo supera el tamaño máximo permitido.';
        case 'invalid_file_type': return 'Ese tipo de archivo no está permitido.';
        case 'invalid_dimensions': return 'La imagen no cumple el tamaño pedido (cuadrada, 128×128 a 512×512).';
        case 'rate_limited': return 'Demasiados intentos. Esperá un momento y probá de nuevo.';
        case 'unauthorized': return 'Tu sesión no es válida. Iniciá sesión de nuevo.';
        case 'not_found': return 'No se encontró lo que buscabas.';
        case 'validation_error': return 'Revisá los datos ingresados.';
        default: {
            const delServidor = (mensajeServidor ?? '').trim();
            return delServidor || 'Servicio no disponible. Probá más tarde.';
        }
    }
}

function soloDesarrollo(...args: unknown[]) {
    if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.debug('[api]', ...args);
    }
}

// Llamada a la API v1 con su sobre único. Devuelve `data` en éxito;
// en error lanza ApiError con el código estable que devuelve el servidor.
async function pedir<T>(ruta: string, metodo: string, cuerpo?: unknown, token?: string): Promise<T> {
    let respuesta: Response;
    try {
        const headers = new Headers();
        if (!(cuerpo instanceof FormData)) headers.set('Content-Type', 'application/json');
        if (token) headers.set('Authorization', `Bearer ${token}`);
        respuesta = await fetch(`${API_BASE}${ruta}`, {
            method: metodo,
            headers,
            body: cuerpo === undefined ? undefined : (cuerpo instanceof FormData ? cuerpo : JSON.stringify(cuerpo)),
        });
    } catch (err) {
        soloDesarrollo('fallo de red:', err);
        throw new ApiError('network_error', 'No se pudo conectar con el servicio. Revisá tu conexión.', 0);
    }

    let cuerpoJson: unknown = null;
    try {
        cuerpoJson = await respuesta.json();
    } catch {
        soloDesarrollo('respuesta no JSON:', respuesta.status);
    }

    const sobre = (typeof cuerpoJson === 'object' && cuerpoJson !== null) ? cuerpoJson as Record<string, unknown> : {};
    if (respuesta.ok && sobre.success === true) {
        return sobre.data as T;
    }
    if (respuesta.ok) {
        // Sin sobre reconocido: se devuelve el cuerpo tal cual (defensivo).
        return cuerpoJson as T;
    }

    const errorApi = (typeof sobre.error === 'object' && sobre.error !== null) ? sobre.error as Record<string, unknown> : {};
    const code = typeof errorApi.code === 'string' && errorApi.code ? errorApi.code : 'internal_error';
    const mensajeServidor = typeof errorApi.message === 'string' ? errorApi.message : undefined;
    throw new ApiError(code, mensajePara(code, mensajeServidor), respuesta.status);
}

// --- Auth: registro (sin confirmación), login y sesiones ------------------------

export async function registrar(input: { email: string; username: string; password: string }): Promise<AuthPayload> {
    return pedir<AuthPayload>('/v1/auth/register', 'POST', {
        email: input.email.trim().toLowerCase(),
        username: input.username.trim(),
        password: input.password,
    });
}

export async function entrar(input: { identifier: string; password: string }): Promise<AuthPayload> {
    return pedir<AuthPayload>('/v1/auth/login', 'POST', {
        identifier: input.identifier.trim(),
        password: input.password,
    });
}

export async function renovar(refreshToken: string): Promise<{ session: ApiSession }> {
    return pedir<{ session: ApiSession }>('/v1/auth/refresh', 'POST', { refreshToken });
}

export async function salir(token: string): Promise<{ loggedOut: boolean }> {
    try {
        await pedir<unknown>('/v1/auth/logout', 'POST', undefined, token);
    } catch {
        // Mejor esfuerzo: el cliente ya borró sus tokens locales.
    }
    return { loggedOut: true };
}

// --- Cuenta propia --------------------------------------------------------------

export async function miPerfil(token: string): Promise<Profile> {
    return pedir<Profile>('/v1/accounts/me', 'GET', undefined, token);
}

export async function actualizarPerfil(
    token: string,
    input: { username?: string; bio?: string },
): Promise<Profile> {
    const cuerpo: Record<string, unknown> = {};
    if (input.username !== undefined) cuerpo.username = input.username.trim();
    if (input.bio !== undefined) cuerpo.bio = input.bio;
    return pedir<Profile>('/v1/accounts/me', 'PATCH', cuerpo, token);
}

export async function subirAvatar(token: string, archivo: File): Promise<{ avatarUrl: string }> {
    const form = new FormData();
    form.append('avatar', archivo);
    return pedir<{ avatarUrl: string }>('/v1/accounts/me/avatar', 'POST', form, token);
}

// La skin siempre viaja renombrada a `Skin.png` (y la capa a `Cape.png`):
// el nombre original del archivo nunca manda, así una descarga tipo
// `cape_Microsoft_Migration_<hash>.png` no puede romper la subida.
export async function subirSkin(
    token: string,
    archivo: File,
    modelo: 'classic' | 'slim' = 'classic',
): Promise<{ skinUrl: string; skinModel: 'classic' | 'slim' }> {
    const renombrado = new File([archivo], 'Skin.png', { type: 'image/png' });
    const form = new FormData();
    form.append('skin', renombrado);
    form.append('model', modelo);
    return pedir<{ skinUrl: string; skinModel: 'classic' | 'slim' }>('/v1/accounts/me/skin', 'POST', form, token);
}

export async function subirCapa(token: string, archivo: File): Promise<{ capeUrl: string }> {
    const renombrado = new File([archivo], 'Cape.png', { type: 'image/png' });
    const form = new FormData();
    form.append('cape', renombrado);
    return pedir<{ capeUrl: string }>('/v1/accounts/me/cape', 'POST', form, token);
}

/** Cierra la sesión del launcher: Yggdrasil deja de validar ese clientToken. */
export async function revocarSesionLauncher(token: string): Promise<{ online: boolean }> {
    return pedir<{ online: boolean }>('/v1/accounts/me/launcher-session/revoke', 'POST', undefined, token);
}
