import { computed, ref } from 'vue';
import { guardarCache, leerCache } from '@/Common/Composables/githubCache';

// ============================================================================
// Composable useUltimaVersionMinecraft — Última release de Minecraft según
// el manifiesto oficial de Mojang. Se cachea 15 min para no golpear la API
// en cada visita a la home. Si Mojang no responde, la sección muestra el
// rango sin el número y el total queda en blanco.
// ============================================================================

const MANIFIESTO_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const CLAVE_MANIFESTO = 'sl:mc-manifest:v1';

interface VersionManifiesto {
    id: string;
    type: string;
}

interface ManifiestoMinecraft {
    latest: {
        release: string;
        snapshot: string;
    };
    versions: VersionManifiesto[];
}

const manifiesto = ref<ManifiestoMinecraft | null>(null);
const cargando = ref(false);

export function useUltimaVersionMinecraft() {
    const ultima = computed(() => manifiesto.value?.latest.release ?? '');
    const totalVersiones = computed(() => manifiesto.value?.versions.length ?? 0);
    const totalSnapshots = computed(
        () => manifiesto.value?.versions.filter((v) => v.type === 'snapshot').length ?? 0,
    );

    async function load(): Promise<void> {
        if (manifiesto.value || cargando.value) return;
        const enCache = leerCache<ManifiestoMinecraft>(CLAVE_MANIFESTO);
        if (enCache && enCache.latest?.release) {
            manifiesto.value = enCache;
            return;
        }
        cargando.value = true;
        try {
            const res = await fetch(MANIFIESTO_URL);
            if (!res.ok) throw new Error(`Mojang respondió ${res.status}`);
            const datos = (await res.json()) as ManifiestoMinecraft;
            if (datos?.latest?.release) {
                manifiesto.value = datos;
                guardarCache(CLAVE_MANIFESTO, datos);
            }
        } catch {
            // Sin manifiesto la sección se sigue leyendo bien con el rango genérico.
        } finally {
            cargando.value = false;
        }
    }

    return { ultima, totalVersiones, totalSnapshots, cargando, load };
}
