import { ref } from 'vue';
import { guardarCache, leerCache } from '@/Common/Composables/githubCache';

// ============================================================================
// Composable useVersion — Versión viva del proyecto sin hardcodear.
// Prioridad: última release de GitHub; si la API está limitada, el badge de
// shields.io (la misma fuente que el README) y, al final, el README.
// Todo lo que viene de red se cachea en localStorage (15 min) para no
// golpear el rate limit y pintar los badges al instante.
// ============================================================================

const RELEASES_URL = 'https://api.github.com/repos/NovaStepStudio/StepLauncher/releases?per_page=10';
const WORKER_RELEASES_URL = 'https://steplauncher.stepnicka012.workers.dev/updates/steplauncher/releases';
const WORKER_PRERELEASES_URL = 'https://steplauncher.stepnicka012.workers.dev/updates/steplauncher/prereleases';
const SHIELDS_VERSION_URL = 'https://img.shields.io/github/v/release/NovaStepStudio/StepLauncher';
const README_URL = 'https://raw.githubusercontent.com/NovaStepStudio/StepLauncher/main/README.md';

const CLAVE_VERSION = 'sl:version:v2';

const version = ref('');
const loading = ref(false);
const loaded = ref(false);

interface ItemRelease {
    tag_name: string;
    draft: boolean;
    prerelease: boolean;
}

function normalizarBadge(raw: string): string {
    // raw llega como "2.5.0--beta" → "2.5.0-beta".
    const limpio = raw.replace(/--/g, '-').trim();
    if (!limpio) return '';
    return limpio.startsWith('v') ? limpio : `v${limpio}`;
}

function normalizarTag(tag: string): string {
    // Acepta tags raros del historial ("StepLauncher-v2.5.0-beta.2",
    // "vStepLauncher-v2.5.0-beta.3", "2.3.1") y devuelve "v2.5.0-beta.2".
    const texto = tag.trim();
    if (!texto) return '';
    const match = texto.match(/(\d+\.\d+\.\d+[^,\s)\]]*)/);
    if (!match) return '';
    const limpio = (match[1] ?? '').replace(/[.,;:]+$/, '').toLowerCase();
    if (!limpio) return '';
    return `v${limpio}`;
}

function elegirVersion(lista: ItemRelease[]): string {
    const vigentes = lista.filter((r) => r.tag_name && !r.draft);
    if (vigentes.length === 0) return '';
    // La estable manda; si solo hay previas, se muestra la más nueva.
    const estable = vigentes.find((r) => !r.prerelease);
    return normalizarTag((estable ?? vigentes[0])?.tag_name ?? '');
}

function extraerDelReadme(texto: string): string {
    // Busca "badge/Versión-<version>-<color>" en el markdown del README.
    const match = texto.match(/badge\/Versi[oó]n-([A-Za-z0-9._\-]+?)-[0-9a-fA-F]{4,}/);
    if (!match) return '';
    return normalizarBadge(match[1] ?? '');
}

async function versionDesde(url: string): Promise<string> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} respondió ${res.status}`);
    const raw = (await res.json()) as ItemRelease[];
    if (!Array.isArray(raw)) throw new Error(`${url} devolvió algo inesperado`);
    return elegirVersion(raw);
}

async function cargarDesdeApi(): Promise<string> {
    try {
        const v = await versionDesde(RELEASES_URL);
        if (v) return v;
    } catch {
        // GitHub caído o con rate limit: se prueba el worker.
    }
    const v = await versionDesde(WORKER_RELEASES_URL);
    if (v) return v;
    return versionDesde(WORKER_PRERELEASES_URL);
}

async function cargarDesdeReadme(): Promise<string> {
    const res = await fetch(README_URL);
    if (!res.ok) throw new Error(`README respondió ${res.status}`);
    const texto = await res.text();
    return extraerDelReadme(texto);
}

async function cargarDesdeShields(): Promise<string> {
    // El badge público de shields.io muestra la última release del repo
    // (v2.6.0) y responde con CORS, así que sirve de respaldo cuando la
    // API de GitHub agota la cuota por IP.
    const res = await fetch(SHIELDS_VERSION_URL);
    if (!res.ok) throw new Error(`shields.io respondió ${res.status}`);
    const svg = await res.text();
    const match = svg.match(/<title>release:\s*([^<]+)<\/title>/i);
    if (!match) throw new Error('shields.io no devolvió la versión');
    return normalizarBadge(match[1] ?? '');
}

export function useVersion() {
    async function load() {
        if (loaded.value || loading.value) return;
        // La caché pinta el badge al instante sin gastar cuota de GitHub.
        const enCache = leerCache<string>(CLAVE_VERSION);
        if (enCache) {
            version.value = enCache;
            loaded.value = true;
            return;
        }
        loading.value = true;
        try {
            let v = '';
            try {
                v = await cargarDesdeApi();
            } catch {
                v = '';
            }
            if (!v) {
                try {
                    v = await cargarDesdeShields();
                } catch {
                    v = '';
                }
            }
            if (!v) {
                try {
                    v = await cargarDesdeReadme();
                } catch {
                    v = '';
                }
            }
            if (v) {
                version.value = v;
                guardarCache(CLAVE_VERSION, v);
                loaded.value = true;
            }
        } finally {
            loading.value = false;
        }
    }

    return { version, loading, load };
}
