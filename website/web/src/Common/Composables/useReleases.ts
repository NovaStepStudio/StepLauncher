import { ref, computed } from 'vue';
import { guardarCache, leerCache } from '@/Common/Composables/githubCache';

// ============================================================================
// Composable useReleases — Últimos releases del repo en GitHub.
// Expone el último release estable, el último prerelease y los datos del repo
// (estrellas, forks) para las páginas de Descarga y Acerca De.
// Si la API de GitHub falla (rate limit, caída), usa como fallback el worker
// propio con releases y previas ya filtrados, sin token:
//   /updates/steplauncher/releases + /updates/steplauncher/prereleases
// La lista y el repo se cachean en localStorage (15 min) para no gastar
// la cuota de GitHub y pintar al instante.
// ============================================================================

const OWNER = 'NovaStepStudio';
const REPO = 'StepLauncher';
const WORKER_BASE = 'https://steplauncher.stepnicka012.workers.dev/updates/steplauncher';

const CLAVE_RELEASES = 'sl:releases:v2';
const CLAVE_REPO = 'sl:repo';
const CLAVE_DOWNLOADS = 'sl:downloads';
const SHIELDS_DOWNLOADS_URL = 'https://img.shields.io/github/downloads/NovaStepStudio/StepLauncher/total';

export interface ReleaseAsset {
    name: string;
    size: number;
    downloads: number;
    url: string;
}

export interface GithubRelease {
    tag: string;
    name: string;
    body: string;
    publishedAt: string;
    prerelease: boolean;
    draft: boolean;
    url: string;
    assets: ReleaseAsset[];
}

export interface RepoInfo {
    stars: number;
    forks: number;
    url: string;
}

export type PlatformKey = 'windows' | 'macos' | 'linux' | 'android' | 'other';

export type ReleaseChannel = 'stable' | 'beta' | 'alpha';

// Canal del release según su tag: si menciona alpha es alpha, si es previa
// pero no alpha (beta, rc, pre...) se agrupa como beta, si no es previa es estable.
export function channelOf(tag: string, prerelease: boolean): ReleaseChannel {
    if (!prerelease) return 'stable';
    if (tag.toLowerCase().includes('alpha')) return 'alpha';
    return 'beta';
}

const releases = ref<GithubRelease[]>([]);
const repo = ref<RepoInfo>({ stars: 0, forks: 0, url: `https://github.com/${OWNER}/${REPO}` });
const downloads = ref<number | null>(null);
const loaded = ref(false);
const loading = ref(false);
const error = ref('');

export function platformOf(fileName: string): PlatformKey {
    const n = fileName.toLowerCase();
    // Android va primero: sus nombres pueden traer "linux" en la UA del asset
    // y el APK debe caer en su propio grupo apenas GitHub lo publique (2.7+).
    if (n.endsWith('.apk') || n.endsWith('.aab') || n.includes('android')) return 'android';
    if (n.endsWith('.exe') || n.endsWith('.msi') || n.includes('windows') || n.includes('win64') || n.includes('win-') || n.includes('-win') || n.includes('win32')) return 'windows';
    if (n.endsWith('.dmg') || n.includes('macos') || n.includes('darwin') || n.includes('apple')) return 'macos';
    if (n.endsWith('.appimage') || n.endsWith('.deb') || n.endsWith('.rpm') || n.endsWith('.tar.gz') || n.includes('linux')) return 'linux';
    return 'other';
}

// Arquitectura del asset según el estándar nuevo (amd64/aarch64/x86_64) y el viejo (x64/ia32).
export function archOf(fileName: string): string {
    const n = fileName.toLowerCase();
    if (n.includes('aarch64') || n.includes('arm64')) return 'ARM64';
    if (n.includes('x86_64') || n.includes('amd64') || n.includes('x64') || n.includes('win64')) return 'x64';
    if (n.includes('ia32') || n.includes('i386')) return 'x86';
    return '';
}

// Tipo de paquete: instalador vs portable/binario suelto.
export function kindOf(fileName: string): string {
    const n = fileName.toLowerCase();
    if (n.endsWith('.apk') || n.endsWith('.aab')) return 'APK';
    if (n.includes('installer') || n.endsWith('.msi') || n.endsWith('.deb') || n.endsWith('.rpm')) return 'Instalador';
    if (n.endsWith('.zip') || n.endsWith('.appimage')) return 'Portable';
    return '';
}

export function assetsByPlatform(rel: GithubRelease | undefined): Record<PlatformKey, ReleaseAsset[]> {
    const groups: Record<PlatformKey, ReleaseAsset[]> = { windows: [], macos: [], linux: [], android: [], other: [] };
    if (!rel) return groups;
    for (const a of rel.assets) groups[platformOf(a.name)].push(a);
    return groups;
}

export function formatSize(bytes: number): string {
    if (!bytes || bytes <= 0) return '—';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(iso: string): string {
    if (!iso) return '—';
    try {
        return new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
        return '—';
    }
}

interface RawAsset {
    name: string;
    size: number;
    download_count: number;
    browser_download_url: string;
}

interface RawRelease {
    tag_name: string;
    name: string;
    body: string;
    published_at: string;
    prerelease: boolean;
    draft: boolean;
    html_url: string;
    assets: RawAsset[];
}

async function fetchJson(url: string): Promise<RawRelease[]> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} respondió ${res.status}`);
    return (await res.json()) as RawRelease[];
}

// Trae TODAS las releases (no solo las últimas 10): el total de descargas
// del proyecto vive repartido en el historial completo. Se corta cuando
// una página viene incompleta o vacía, con un tope por seguridad.
async function fetchTodasLasReleases(): Promise<RawRelease[]> {
    const todas: RawRelease[] = [];
    for (let pagina = 1; pagina <= 5; pagina++) {
        const lote = await fetchJson(
            `https://api.github.com/repos/${OWNER}/${REPO}/releases?per_page=100&page=${pagina}`,
        );
        todas.push(...lote);
        if (lote.length < 100) break;
    }
    return todas;
}

// Convierte el texto compacto de shields ("239", "1.2k", "3.4M") a número.
function numeroCompacto(raw: string): number {
    const texto = raw.trim().toLowerCase().replace(/,/g, '');
    const match = texto.match(/^(\d+(?:\.\d+)?)\s*([kmb])?/);
    if (!match) return 0;
    const base = Number(match[1] ?? '0');
    const sufijo = match[2] ?? '';
    const escala = sufijo === 'k' ? 1e3 : sufijo === 'm' ? 1e6 : sufijo === 'b' ? 1e9 : 1;
    return Math.round(base * escala);
}

// El badge de shields.io es la misma cifra que muestra el README y no
// consume cuota de la API de GitHub.
async function descargasDesdeBadge(): Promise<number> {
    const res = await fetch(SHIELDS_DOWNLOADS_URL);
    if (!res.ok) throw new Error(`shields.io respondió ${res.status}`);
    const svg = await res.text();
    const match = svg.match(/<title>downloads:\s*([^<]+)<\/title>/i);
    if (!match) throw new Error('shields.io no devolvió las descargas');
    return numeroCompacto(match[1] ?? '');
}

function mapearReleases(raw: RawRelease[]): GithubRelease[] {
    return raw.map((r) => ({
        tag: r.tag_name,
        name: r.name || r.tag_name,
        body: r.body || '',
        publishedAt: r.published_at,
        prerelease: r.prerelease,
        draft: r.draft,
        url: r.html_url,
        assets: (r.assets || []).map((a) => ({
            name: a.name,
            size: a.size,
            downloads: a.download_count,
            url: a.browser_download_url,
        })),
    }));
}

// Fallback sin token: junta estables + previas del worker, saca duplicados
// por tag y ordena de más nuevo a más viejo (igual que GitHub).
// Tolera que uno de los dos endpoints falle mientras el otro responda.
async function cargarDesdeWorker(): Promise<GithubRelease[]> {
    const resultados = await Promise.allSettled([
        fetchJson(`${WORKER_BASE}/releases`),
        fetchJson(`${WORKER_BASE}/prereleases`),
    ]);
    const crudo = resultados.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    if (crudo.length === 0) throw new Error('El worker no devolvió releases');
    const vistos = new Set<string>();
    return mapearReleases(
        crudo
            .filter((r) => {
                if (vistos.has(r.tag_name)) return false;
                vistos.add(r.tag_name);
                return true;
            })
            .sort((a, b) => Date.parse(b.published_at || '') - Date.parse(a.published_at || '')),
    );
}

async function loadReleases() {
    // La caché evita pedirle a GitHub en cada visita (rate limit de 60/h).
    const enCache = leerCache<GithubRelease[]>(CLAVE_RELEASES);
    if (enCache && enCache.length > 0) {
        releases.value = enCache;
        return;
    }
    try {
        releases.value = mapearReleases(await fetchTodasLasReleases());
    } catch {
        releases.value = await cargarDesdeWorker();
    }
    if (releases.value.length > 0) guardarCache(CLAVE_RELEASES, releases.value);
}

async function loadDownloads() {
    const enCache = leerCache<number>(CLAVE_DOWNLOADS);
    if (typeof enCache === 'number' && enCache > 0) {
        downloads.value = enCache;
        return;
    }
    try {
        const total = await descargasDesdeBadge();
        if (total > 0) {
            downloads.value = total;
            guardarCache(CLAVE_DOWNLOADS, total);
            return;
        }
    } catch {
        // Sin shields se usa la suma del historial de releases.
    }
    const total = releases.value.reduce(
        (suma, release) => suma + release.assets.reduce((parcial, asset) => parcial + asset.downloads, 0),
        0,
    );
    if (total > 0) downloads.value = total;
}

async function loadRepo() {
    const enCache = leerCache<RepoInfo>(CLAVE_REPO);
    if (enCache) {
        repo.value = enCache;
        return;
    }
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}`);
    if (!res.ok) throw new Error(`GitHub respondió ${res.status}`);
    const raw = (await res.json()) as { stargazers_count: number; forks_count: number; html_url: string };
    repo.value = { stars: raw.stargazers_count, forks: raw.forks_count, url: raw.html_url };
    guardarCache(CLAVE_REPO, repo.value);
}

export function useReleases() {
    async function load() {
        if (loaded.value || loading.value) return;
        loading.value = true;
        error.value = '';
        try {
            // Los releases (GitHub o worker) deciden si hay error o no.
            await loadReleases();
            loaded.value = true;
        } catch {
            error.value = 'No se pudo contactar a GitHub. Probá de nuevo en un rato.';
        } finally {
            loading.value = false;
        }
        // Estrellas/forks y descargas totales: mejor esfuerzo, no bloquean.
        try {
            await loadRepo();
        } catch {
            // Se conservan los valores previos.
        }
        try {
            await loadDownloads();
        } catch {
            // Si todo falla, la UI muestra el guion.
        }
    }

    const stable = computed(() => releases.value.find((r) => !r.prerelease && !r.draft));
    const prerelease = computed(() => releases.value.find((r) => r.prerelease && !r.draft));
    const main = computed(() => stable.value ?? prerelease.value);

    // Todas las previas por canal (beta y alpha), sin borradores.
    const betas = computed(() =>
        releases.value.filter((r) => !r.draft && channelOf(r.tag, r.prerelease) === 'beta'),
    );
    const alphas = computed(() =>
        releases.value.filter((r) => !r.draft && channelOf(r.tag, r.prerelease) === 'alpha'),
    );

    return { releases, repo, downloads, loaded, loading, error, load, stable, prerelease, main, betas, alphas, assetsByPlatform };
}
