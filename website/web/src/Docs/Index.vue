<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { marked } from 'marked';
import { IconBook, IconSearch, IconX, IconChevronLeft, IconChevronRight, IconBrandGithub } from '@tabler/icons-vue';
import { DOCS, DOC_CATEGORIAS, docPorSlug, indiceDeDoc, type DocMeta } from '@/Docs/docs';

const route = useRoute();
const router = useRouter();

// Slug visible: /docs o /docs/:slug (por defecto la bienvenida).
const slug = computed(() => {
    const raw = route.params.slug;
    const s = Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '');
    return typeof s === 'string' && s.trim() !== '' ? s : 'bienvenida';
});

const meta = computed(() => docPorSlug(slug.value));
const indice = computed(() => indiceDeDoc(meta.value.slug));
const anterior = computed(() => (indice.value > 0 ? DOCS[indice.value - 1]! : null));
const siguiente = computed(() => (indice.value < DOCS.length - 1 ? DOCS[indice.value + 1]! : null));

// Buscador del índice lateral.
const consulta = ref('');
const buscando = computed(() => consulta.value.trim() !== '');
const filtrados = computed(() => {
    const q = consulta.value.trim().toLowerCase();
    if (q === '') return DOCS;
    return DOCS.filter((d) => `${d.titulo} ${d.descripcion}`.toLowerCase().includes(q));
});

// Sidebar agrupado por sección: escala solo agregando líneas en docs.ts.
const grupos = computed(() =>
    DOC_CATEGORIAS.map((c) => ({
        ...c,
        docs: filtrados.value.filter((d) => d.categoria === c.id),
    })).filter((g) => g.docs.length > 0),
);

function limpiar() {
    consulta.value = '';
}

// Contenido Markdown: se fetchiá de /docs/<seccion>/<slug>.md
// (web/public/docs) y se renderiza con Marked sobre .md-body.
// Se quita el primer H1 porque el hero ya muestra el título.
const markdown = ref('');
const cargando = ref(true);
const error = ref('');
const articuloEl = ref<HTMLElement | null>(null);

async function cargar() {
    cargando.value = true;
    error.value = '';
    markdown.value = '';
    try {
        const res = await fetch(`/docs/${meta.value.archivo}`, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        markdown.value = await res.text();
    } catch (e) {
        if (import.meta.env.DEV) console.error('[Docs] no se pudo cargar el documento:', e);
        error.value = 'No se pudo cargar este documento. Revisá tu conexión o reintentá.';
    } finally {
        cargando.value = false;
        await nextTick();
        postProcesar();
        irAHashInicial();
    }
}

// Sin el primer "# Título": el hero ya lo muestra y duplicarlo suma ruido.
const contenido = computed(() => markdown.value.replace(/^\s*#[^#\n]*\n/, ''));

const html = computed(() => (contenido.value ? (marked.parse(contenido.value) as string) : ''));

// Genera un slug estable por título (sin tildes ni símbolos).
function slugificar(texto: string): string {
    return texto
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
}

interface Encabezado {
    titulo: string;
    id: string;
    nivel: number;
}

// Todos los ## y ### en orden: los ## alimentan el TOC y todos
// reciben id + anchor compartible (/docs/<slug>#<id>).
const encabezados = computed<Encabezado[]>(() => {
    if (!contenido.value) return [];
    try {
        const salida: Encabezado[] = [];
        for (const t of marked.lexer(contenido.value)) {
            if (t.type === 'heading' && (t.depth === 2 || t.depth === 3)) {
                salida.push({ titulo: t.text, id: slugificar(t.text), nivel: t.depth });
            }
        }
        return salida;
    } catch {
        return [];
    }
});

const toc = computed(() => encabezados.value.filter((e) => e.nivel === 2));

// Callouts estilo GitHub: `> [!NOTE]`, `[!TIP]`, `[!WARNING]`, `[!DEV]`, `[!INFO]`.
const MARCADORES: Record<string, string> = {
    NOTE: 'Note',
    TIP: 'Tip',
    WARNING: 'Warning',
    DEV: 'Dev',
    INFO: 'Info',
};

// Tras renderizar: ids + anchors en títulos, pestaña nueva en
// externos y transformación de callouts. Todo por DOM, sin depender
// de la API interna de renderers de Marked.
function postProcesar() {
    if (!articuloEl.value) return;
    const hs = articuloEl.value.querySelectorAll('h2, h3');
    hs.forEach((el, i) => {
        const item = encabezados.value[i];
        if (item) el.id = item.id;
        if (!el.querySelector('.HAnchor') && el.id) {
            const a = document.createElement('a');
            a.className = 'HAnchor';
            a.href = `#${el.id}`;
            a.setAttribute('aria-label', `Enlazar la sección ${el.id}`);
            a.textContent = '#';
            el.appendChild(a);
        }
    });
    // Los enlaces externos del Markdown abren en pestaña nueva.
    articuloEl.value.querySelectorAll('a[href^="http"]').forEach((a) => {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
    });
    // `> [!TIPO]` al inicio de un blockquote → caja de color.
    articuloEl.value.querySelectorAll('blockquote').forEach((b) => {
        const p = b.querySelector('p');
        if (!p || b.classList.contains('Callout')) return;
        const m = p.textContent?.match(/^\[!(NOTE|TIP|WARNING|DEV|INFO)\]\s*/);
        if (!m?.[1]) return;
        b.classList.add('Callout', MARCADORES[m[1]] ?? 'Note');
        p.innerHTML = p.innerHTML.replace(/^\[!(NOTE|TIP|WARNING|DEV|INFO)\]\s*(<br\s*\/?>)?/, '');
    });
}

// Los enlaces internos del Markdown ([Texto](./slug)) navegan por el router
// en vez de recargar, y los # actualizan la URL para que el bloque exacto
// sea compartible: /docs/instalacion#actualizar.
function alClicArticulo(ev: MouseEvent) {
    const a = (ev.target as HTMLElement).closest('a');
    if (!a || !articuloEl.value?.contains(a)) return;
    const href = a.getAttribute('href') ?? '';
    const interno = href.match(/^\.\/([a-z0-9-]+)\/?$/);
    if (interno?.[1] && DOCS.some((d) => d.slug === interno[1])) {
        ev.preventDefault();
        void router.push(`/docs/${interno[1]}`);
        return;
    }
    if (href.startsWith('#') && href.length > 1) {
        ev.preventDefault();
        fijarHash(href.slice(1), true);
    }
}

// Fija el hash sin recargar (URL compartible) y baja al bloque.
function fijarHash(id: string, suave: boolean) {
    window.history.replaceState(null, '', `#${id}`);
    document.getElementById(id)?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
}

function irASeccion(id: string) {
    fijarHash(id, true);
}

// Al abrir un enlace con hash (o volver con el navegador), baja al bloque
// una vez que el Markdown ya está renderizado y con ids.
function irAHashInicial() {
    const hash = typeof route.hash === 'string' ? route.hash.replace(/^#/, '') : '';
    if (hash) {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else {
        document.getElementById('docs-top')?.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
}

function irASlug(s: string) {
    if (s === meta.value.slug) {
        document.getElementById('docs-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
    }
    void router.push(`/docs/${s}`);
}

function volverArriba() {
    window.history.replaceState(null, '', window.location.pathname);
    document.getElementById('docs-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

onMounted(() => cargar());
watch(meta, () => cargar());
// Cambio de hash con el mismo doc (atrás/adelante del navegador).
watch(
    () => route.hash,
    (h) => {
        const id = typeof h === 'string' ? h.replace(/^#/, '') : '';
        if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
);
</script>

<template>
    <div class="Docs" id="docs-top">
        <div class="Top">
            <div class="Intro sl-enter">
                <p class="Ruta">
                    <IconBook stroke="2" />
                    <span>Documentación</span>
                    <i></i>
                    <span class="Aqui">{{ meta.titulo }}</span>
                </p>
                <h1>Docs de StepLauncher</h1>
                <p class="Bajada">Guías detalladas del proyecto, el launcher y Minecraft/Mojang. Cada doc es un Markdown en <code>/docs/&lt;seccion&gt;/</code> renderizado con Marked, y cada título tiene su anchor <code>#</code> compartible.</p>
                <label class="Search">
                    <IconSearch stroke="2" />
                    <input v-model="consulta" type="search" placeholder="Buscar docs: probá con «java», «mods» o «yggdrasil»…" aria-label="Buscar en la documentación">
                    <button v-if="buscando" class="Clear" type="button" aria-label="Limpiar búsqueda" @click="limpiar">
                        <IconX stroke="2" />
                    </button>
                    <span class="Kbd">{{ filtrados.length }}</span>
                </label>
                <p class="Meta">{{ DOCS.length }} documentos · {{ DOC_CATEGORIAS.length }} secciones · en español</p>
            </div>
        </div>
        <div class="Cuerpo">
            <aside class="Side" aria-label="Índice de documentos">
                <div v-for="g in grupos" :key="g.id" class="Grupo">
                    <b>{{ g.titulo }}</b>
                    <button
                        v-for="d in (g.docs as DocMeta[])"
                        :key="d.slug"
                        type="button"
                        class="DocLink"
                        :class="{ active: d.slug === meta.slug }"
                        @click="irASlug(d.slug)"
                    >
                        {{ d.titulo }}
                    </button>
                </div>
                <div v-if="grupos.length === 0" class="SideEmpty">
                    <p>Nada coincide con esa búsqueda.</p>
                    <button type="button" class="LinkBtn" @click="limpiar">limpiar</button>
                </div>
            </aside>
            <div class="Main">
                <p v-if="buscando" class="ResultCount">
                    {{ filtrados.length }} {{ filtrados.length === 1 ? 'resultado' : 'resultados' }} para "{{ consulta }}"
                    <button type="button" class="LinkBtn" @click="limpiar">limpiar</button>
                </p>
                <div v-if="cargando" class="Skeleton" aria-label="Cargando documento">
                    <span class="Sk SkTitle"></span>
                    <span class="Sk SkLead"></span>
                    <span class="Sk SkLine"></span>
                    <span class="Sk SkLine W90"></span>
                    <span class="Sk SkLine W75"></span>
                    <span class="Sk SkSub"></span>
                    <span class="Sk SkLine"></span>
                    <span class="Sk SkLine W85"></span>
                    <span class="Sk SkSub"></span>
                    <span class="Sk SkLine W70"></span>
                    <span class="Sk SkLine"></span>
                </div>
                <div v-else-if="error" class="StateCard">
                    <b>{{ error }}</b>
                    <button class="Btn" type="button" @click="cargar">Reintentar</button>
                </div>
                <template v-else>
                    <nav v-if="toc.length > 0" class="Toc sl-fade" aria-label="En esta página">
                        <b>En esta página</b>
                        <a v-for="t in toc" :key="t.id" :href="`#${t.id}`" @click.prevent="irASeccion(t.id)">{{ t.titulo }}</a>
                    </nav>
                    <article :key="meta.slug" ref="articuloEl" class="md-body Articulo sl-fade" v-html="html" @click="alClicArticulo"></article>
                </template>
                <nav class="Paginacion" aria-label="Anterior y siguiente">
                    <button v-if="anterior" type="button" class="PageBtn" @click="irASlug(anterior.slug)">
                        <IconChevronLeft stroke="2" />
                        <span><small>Anterior</small><b>{{ anterior.titulo }}</b></span>
                    </button>
                    <span v-else></span>
                    <button v-if="siguiente" type="button" class="PageBtn Next" @click="irASlug(siguiente.slug)">
                        <span><small>Siguiente</small><b>{{ siguiente.titulo }}</b></span>
                        <IconChevronRight stroke="2" />
                    </button>
                    <span v-else></span>
                </nav>
                <div class="Ayuda">
                    <div class="AyudaTxt">
                        <b>¿Algo no cierra?</b>
                        <p>Las docs son Markdown abierto: si ves algo desactualizado, avisá en GitHub.</p>
                    </div>
                    <div class="Acciones">
                        <button class="BtnPrimary" type="button" @click="volverArriba">Volver arriba</button>
                        <a class="Btn" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                            <IconBrandGithub stroke="2" />
                            GitHub
                        </a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
.Docs{
    display: flex;
    flex-direction: column;
    align-items: center;
    background: #000;
    padding: 6.5rem 1.5rem 4rem 1.5rem;
    .Top{
        display: flex;
        flex-direction: column;
        gap: 1.6rem;
        width: 100%;
        max-width: 72rem;
        margin-bottom: 2.5rem;
        &::after{
            content:'';
            position: absolute;
            inset:0;
            width:100%;
            height: 50dvh;
            background: url('../../assets/background/11.webp');
            background-position: center center;
            background-size: cover;
            opacity: 0.5;
            filter: blur(4px);
            mask: linear-gradient(black,transparent);
            z-index: 1;
        }
        .Intro{
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: .9rem;
            padding: 1.8rem 0 0 0;
            z-index: 2;
            .Ruta{
                display: flex;
                align-items: center;
                gap: .45rem;
                margin: 0;
                font-size: .7rem;
                text-transform: uppercase;
                letter-spacing: .12em;
                opacity: .55;
                font-family: 'Lexend';
                svg{
                    width: 1rem;
                    height: 1rem;
                }
                i{
                    width: 3px;
                    height: 3px;
                    border-radius: 99rem;
                    background: #fff;
                    opacity: .6;
                }
                .Aqui{
                    opacity: 1;
                    color: #fff;
                }
            }
            h1{
                margin: 0;
                font-family: 'Lexend';
                font-size: 2.6rem;
                font-weight: 650;
                line-height: 1.1;
                letter-spacing: -.02em;
            }
            .Bajada{
                margin: 0;
                max-width: 36rem;
                font-size: .92rem;
                line-height: 1.65;
                opacity: .65;
                code{
                    font-family: monospace;
                    font-size: .8rem;
                    padding: .1rem .35rem;
                    border-radius: .35rem;
                    border: 1px solid #ffffff20;
                    background: #ffffff0d;
                }
            }
            .Search{
                display: flex;
                align-items: center;
                gap: .6rem;
                width: 100%;
                max-width: 32rem;
                padding: .8rem 1rem;
                border-radius: .8rem;
                border: 1px solid #ffffff2e;
                background: #ffffff0d;
                box-shadow: 0 0 0 4px #ffffff08;
                transition: border-color 150ms, box-shadow 150ms;
                &:focus-within{
                    border-color: #ffffff60;
                    box-shadow: 0 0 0 4px #ffffff12;
                }
                svg{
                    width: 1.15rem;
                    height: 1.15rem;
                    flex-shrink: 0;
                    opacity: .55;
                }
                input{
                    width: 100%;
                    border: 0;
                    outline: 0;
                    background: transparent;
                    color: #fff;
                    font-size: .9rem;
                    font-family: inherit;
                    &::placeholder{
                        color: #ffffff55;
                    }
                    &::-webkit-search-cancel-button{
                        display: none;
                    }
                }
                .Clear{
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    width: 1.7rem;
                    height: 1.7rem;
                    flex-shrink: 0;
                    padding: 0;
                    border-radius: 99rem;
                    border: 1px solid #ffffff25;
                    background: #ffffff10;
                    color: #fff;
                    cursor: pointer;
                    svg{
                        width: .9rem;
                        height: .9rem;
                        opacity: 1;
                    }
                    &:hover{
                        background: #ffffff1c;
                    }
                }
                .Kbd{
                    flex-shrink: 0;
                    min-width: 2rem;
                    text-align: center;
                    padding: .2rem .55rem;
                    border-radius: .45rem;
                    border: 1px solid #ffffff25;
                    background: #fff;
                    color: #000;
                    font-size: .72rem;
                    font-weight: 800;
                    font-family: 'Lexend';
                }
            }
            .Meta{
                margin: .2rem 0 0 0;
                font-size: .75rem;
                opacity: .45;
            }
        }
    }
    .Cuerpo{
        display: grid;
        grid-template-columns: 15rem 1fr;
        align-items: start;
        gap: 2.5rem;
        width: 100%;
        max-width: 72rem;
        scroll-margin-top: 5rem;
        .Side{
            position: sticky;
            top: 5.5rem;
            display: flex;
            flex-direction: column;
            gap: 1.1rem;
            max-height: calc(100dvh - 7rem);
            overflow-y: auto;
            padding-left: .2rem;
            .Grupo{
                display: flex;
                flex-direction: column;
                align-items: stretch;
                gap: .1rem;
                b{
                    margin-bottom: .3rem;
                    padding-left: .9rem;
                    font-size: .66rem;
                    text-transform: uppercase;
                    letter-spacing: .12em;
                    opacity: .4;
                    font-family: 'Lexend';
                }
                .DocLink{
                    padding: .5rem .9rem;
                    border-left: 2px solid #ffffff1c;
                    border-top: 0;
                    border-right: 0;
                    border-bottom: 0;
                    background: transparent;
                    font-family: inherit;
                    font-size: .82rem;
                    text-align: left;
                    color: #ffffffa6;
                    cursor: pointer;
                    transition: color 150ms, border-color 150ms, background 150ms;
                    &:hover{
                        color: #fff;
                        border-color: #ffffff60;
                        background: linear-gradient(90deg, #ffffff08, transparent);
                    }
                    &.active{
                        color: #fff;
                        font-weight: 700;
                        border-color: #fff;
                        background: linear-gradient(90deg, #ffffff10, transparent);
                    }
                }
            }
            .SideEmpty{
                padding: .8rem .9rem;
                font-size: .8rem;
                opacity: .6;
                p{
                    margin: 0 0 .3rem 0;
                }
                .LinkBtn{
                    padding: 0;
                    border: 0;
                    background: transparent;
                    color: #fff;
                    font-size: inherit;
                    font-weight: 700;
                    font-family: inherit;
                    cursor: pointer;
                    text-decoration: underline;
                    text-underline-offset: 3px;
                }
            }
        }
        .Main{
            display: flex;
            flex-direction: column;
            gap: 1.2rem;
            min-width: 0;
            .ResultCount{
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: .4rem;
                margin: 0;
                font-size: .8rem;
                opacity: .6;
                .LinkBtn{
                    padding: 0;
                    border: 0;
                    background: transparent;
                    color: #fff;
                    font-size: inherit;
                    font-weight: 700;
                    font-family: inherit;
                    cursor: pointer;
                    text-decoration: underline;
                    text-underline-offset: 3px;
                }
            }
            .Skeleton{
                display: flex;
                flex-direction: column;
                gap: .7rem;
                padding: .5rem 0 1rem 0;
                .Sk{
                    display: block;
                    height: .9rem;
                    border-radius: .4rem;
                    background: linear-gradient(90deg, #ffffff0d 25%, #ffffff1c 50%, #ffffff0d 75%);
                    background-size: 200% 100%;
                    animation: docs-shimmer 1.4s ease-in-out infinite;
                }
                .SkTitle{
                    height: 1.6rem;
                    width: 45%;
                    margin-bottom: .4rem;
                }
                .SkLead{
                    width: 95%;
                }
                .SkLine{
                    width: 100%;
                }
                .SkSub{
                    height: 1.2rem;
                    width: 35%;
                    margin-top: .8rem;
                }
                .W90{
                    width: 90%;
                }
                .W85{
                    width: 85%;
                }
                .W75{
                    width: 75%;
                }
                .W70{
                    width: 70%;
                }
            }
            .StateCard{
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 1rem;
                padding: 1.5rem;
                border-radius: .9rem;
                border: 1px dashed #ffffff30;
                background: #ffffff05;
                text-align: center;
                b{
                    font-size: .9rem;
                    font-family: 'Lexend';
                }
                .Btn{
                    padding: .6rem 1.3rem;
                    border-radius: .55rem;
                    font-size: .82rem;
                    font-weight: 700;
                    font-family: inherit;
                    background: #fff;
                    color: #000;
                    border: 1px solid #fff;
                    cursor: pointer;
                    &:hover{
                        filter: brightness(.85);
                    }
                }
            }
            .Toc{
                display: flex;
                flex-direction: column;
                gap: .3rem;
                margin-bottom: .5rem;
                padding: 1rem 1.2rem;
                border-radius: .8rem;
                border: 1px solid #ffffff14;
                background: #ffffff05;
                b{
                    font-size: .68rem;
                    text-transform: uppercase;
                    letter-spacing: .12em;
                    opacity: .4;
                    font-family: 'Lexend';
                    margin-bottom: .2rem;
                }
                a{
                    font-size: .8rem;
                    color: #ffffffa6;
                    text-decoration: none;
                    transition: color 150ms;
                    &:hover{
                        color: #fff;
                    }
                }
            }
            .Articulo{
                // Sin card: el contenido respira sobre el fondo, sin bg ni borde.
                padding: 0;
            }
            .Paginacion{
                display: flex;
                justify-content: space-between;
                gap: .7rem;
                margin-top: .5rem;
                .PageBtn{
                    display: flex;
                    align-items: center;
                    gap: .6rem;
                    padding: .7rem 1rem;
                    border-radius: .8rem;
                    border: 1px solid #ffffff14;
                    background: #ffffff08;
                    color: #fff;
                    font-family: inherit;
                    cursor: pointer;
                    text-align: left;
                    transition: border-color 150ms, background 150ms, transform 150ms;
                    svg{
                        width: 1.1rem;
                        height: 1.1rem;
                        flex-shrink: 0;
                        opacity: .7;
                    }
                    span{
                        display: flex;
                        flex-direction: column;
                        gap: .1rem;
                        small{
                            font-size: .62rem;
                            text-transform: uppercase;
                            letter-spacing: .1em;
                            opacity: .45;
                            font-family: 'Lexend';
                        }
                        b{
                            font-size: .82rem;
                            font-family: 'Lexend';
                        }
                    }
                    &:hover{
                        border-color: #ffffff30;
                        background: #ffffff0d;
                        transform: translateY(-1px);
                    }
                    &.Next{
                        margin-left: auto;
                        text-align: right;
                        span{
                            align-items: flex-end;
                        }
                    }
                }
            }
            .Ayuda{
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 1.2rem;
                width: 100%;
                margin-top: .5rem;
                padding: 1.3rem 1.5rem;
                border-radius: 1rem;
                border: 1px solid #fff;
                background: #fff;
                color: #000;
                .AyudaTxt{
                    display: flex;
                    flex-direction: column;
                    gap: .25rem;
                    b{
                        font-family: 'Lexend';
                        font-size: .95rem;
                    }
                    p{
                        margin: 0;
                        font-size: .8rem;
                        line-height: 1.6;
                        opacity: .65;
                    }
                }
                .Acciones{
                    display: flex;
                    gap: .5rem;
                    flex-shrink: 0;
                    .BtnPrimary,
                    .Btn{
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        gap: .4rem;
                        padding: .6rem 1.1rem;
                        border-radius: .55rem;
                        border: 1px solid #000;
                        font-size: .8rem;
                        font-weight: 700;
                        font-family: inherit;
                        text-decoration: none;
                        cursor: pointer;
                        transition: filter 150ms, background 150ms;
                        svg{
                            width: 1rem;
                            height: 1rem;
                        }
                    }
                    .BtnPrimary{
                        background: #000;
                        color: #fff;
                        &:hover{
                            filter: brightness(1.6);
                        }
                    }
                    .Btn{
                        background: transparent;
                        color: #000;
                        border-color: #00000030;
                        &:hover{
                            background: #0000000d;
                        }
                    }
                }
            }
        }
    }
}
// Shimmer del skeleton: solo opacity de fondo, nada pesado.
@keyframes docs-shimmer{
    0%{
        background-position: 200% 0;
    }
    100%{
        background-position: -200% 0;
    }
}
// Estilos del Markdown renderizado (v-html): anchors, tablas y callouts.
// Van con :deep porque el HTML lo genera Marked fuera del scope.
.Docs .Articulo:deep(h2[id]),
.Docs .Articulo:deep(h3[id]){
    scroll-margin-top: 5.5rem;
}
.Docs .Articulo:deep(.HAnchor){
    margin-left: .5rem;
    font-size: .8em;
    font-weight: 400;
    color: #ffffff50;
    text-decoration: none;
    opacity: 0;
    transition: opacity 150ms, color 150ms;
    &:hover{
        color: #fff;
    }
}
.Docs .Articulo:deep(h2:hover .HAnchor),
.Docs .Articulo:deep(h3:hover .HAnchor){
    opacity: 1;
}
.Docs .Articulo:deep(table){
    display: block;
    width: max-content;
    max-width: 100%;
    overflow-x: auto;
    margin: .9rem auto;
    border: 1px solid #ffffff1c;
    border-radius: .7rem;
    background: #ffffff05;
    border-collapse: collapse;
    font-size: .8rem;
}
.Docs .Articulo:deep(th),
.Docs .Articulo:deep(td){
    padding: .55rem .85rem;
    border-bottom: 1px solid #ffffff12;
    text-align: left;
    vertical-align: top;
}
.Docs .Articulo:deep(th){
    font-family: 'Lexend';
    font-size: .7rem;
    text-transform: uppercase;
    letter-spacing: .08em;
    background: #ffffff08;
    white-space: nowrap;
}
.Docs .Articulo:deep(tr:last-child td){
    border-bottom: 0;
}
.Docs .Articulo:deep(blockquote.Callout){
    margin: .9rem 0;
    padding: .85rem 1.1rem;
    border-radius: .7rem;
    border: 1px solid #ffffff1c;
    border-left: 3px solid #fff;
    background: #ffffff08;
    opacity: 1;
    p{
        margin: .3rem 0;
    }
    &::before{
        display: block;
        margin-bottom: .3rem;
        font-family: 'Lexend';
        font-size: .68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .1em;
    }
    &.Note::before{
        content: 'Nota';
    }
    &.Tip::before{
        content: 'Consejo';
    }
    &.Info::before{
        content: 'Info';
    }
    &.Warning{
        border-left-color: #f5a623;
        &::before{
            content: 'Aviso';
            color: #f5a623;
        }
    }
    &.Dev{
        border-left-color: #7c6cf5;
        background: #7c6cf50d;
        &::before{
            content: 'Dev';
            color: #b3a8ff;
        }
    }
}
@media (max-width: 1000px){
    .Docs{
        .Top{
            .Intro{
                padding-top: .5rem;
                h1{
                    font-size: 2.1rem;
                }
                .Search,
                .Bajada{
                    max-width: none;
                }
            }
        }
        .Cuerpo{
            grid-template-columns: 1fr;
            .Side{
                position: static;
                gap: .8rem;
                max-height: none;
                overflow: visible;
                padding-left: 0;
                .Grupo{
                    b{
                        padding-left: .2rem;
                    }
                    .DocLink{
                        border-left: 0;
                        border: 1px solid #ffffff25;
                        background: #ffffff08;
                        border-radius: 99rem;
                        padding: .5rem .9rem;
                        white-space: nowrap;
                        &.active{
                            background: #fff;
                            border-color: #fff;
                            color: #000;
                        }
                    }
                }
            }
        }
    }
}
@media (max-width: 600px){
    .Docs{
        padding: 5.5rem 1rem 3rem 1rem;
        .Top{
            .Intro{
                h1{
                    font-size: 1.8rem;
                }
            }
        }
        .Cuerpo{
            .Main{
                .Paginacion{
                    flex-direction: column;
                    align-items: stretch;
                    .PageBtn{
                        &.Next{
                            margin-left: 0;
                        }
                    }
                }
                .Ayuda{
                    flex-direction: column;
                    align-items: stretch;
                    text-align: left;
                    .Acciones{
                        flex-direction: column;
                        align-items: stretch;
                    }
                }
            }
        }
    }
}
@media (prefers-reduced-motion: reduce){
    .Docs{
        .Main{
            .Skeleton{
                .Sk{
                    animation: none;
                }
            }
        }
    }
}
</style>
