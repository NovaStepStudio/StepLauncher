<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
    IconArrowRight,
    IconBrandAndroid,
    IconBrandApple,
    IconBrandGithub,
    IconBrandWindows,
    IconCertificate,
    IconDownload,
    IconFile,
    IconTerminal2,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { assetsByPlatform, formatSize, useReleases, type PlatformKey, type ReleaseAsset } from '@/Common/Composables/useReleases';
import { useVersion } from '@/Common/Composables/useVersion';

const { main, releases, downloads, loading, load } = useReleases();
const { version, load: loadVersion } = useVersion();

const sistema = ref<PlatformKey>('windows');

const etiquetaSistema = computed(() => {
    if (sistema.value === 'android') return 'Android';
    if (sistema.value === 'macos') return 'macOS';
    if (sistema.value === 'linux') return 'Linux';
    return 'Windows';
});

function detectarSistema(): PlatformKey {
    const ua = navigator.userAgent.toLowerCase();
    // Android primero: su UA también menciona Linux.
    if (ua.includes('android')) return 'android';
    if (ua.includes('mac')) return 'macos';
    if (ua.includes('linux')) return 'linux';
    return 'windows';
}

// Elige el asset más útil del release para el sistema detectado: instalador
// o APK cuando existe, y como respaldo el primer archivo del grupo.
const archivoRecomendado = computed<ReleaseAsset | null>(() => {
    const r = main.value;
    if (!r) return null;
    const grupo = assetsByPlatform(r)[sistema.value];
    if (!grupo || grupo.length === 0) {
        // En Android sin APK publicado todavía, se recomienda el de escritorio
        // más cercano solo como puerta a los archivos, nunca como descarga móvil.
        if (sistema.value === 'android') return assetsByPlatform(r).windows[0] ?? null;
        return null;
    }
    const preferido = grupo.find((a) => {
        const n = a.name.toLowerCase();
        return (
            n.endsWith('.apk') ||
            n.endsWith('.aab') ||
            n.includes('installer') ||
            n.endsWith('.msi') ||
            n.endsWith('.deb') ||
            n.endsWith('.rpm') ||
            n.endsWith('.dmg') ||
            n.endsWith('.exe') ||
            n.endsWith('.appimage')
        );
    });
    return preferido ?? grupo[0] ?? null;
});

const esAndroidSinApk = computed(
    () => sistema.value === 'android' && !!main.value && assetsByPlatform(main.value).android.length === 0,
);

const grupos = computed(() => assetsByPlatform(main.value));

const plataformasPanel = [
    { key: 'windows' as PlatformKey, label: 'Windows', icono: IconBrandWindows },
    { key: 'macos' as PlatformKey, label: 'macOS', icono: IconBrandApple },
    { key: 'linux' as PlatformKey, label: 'Linux', icono: IconTerminal2 },
    { key: 'android' as PlatformKey, label: 'Android 15+', icono: IconBrandAndroid },
];

const versionTxt = computed(() => main.value?.tag ?? (version.value || '—'));
const canalTxt = computed(() => {
    if (!main.value) return 'GitHub';
    return main.value.prerelease ? 'Versión previa' : 'Versión estable';
});

const formato = new Intl.NumberFormat('es-AR');
const descargasTxt = computed(() => {
    if (typeof downloads.value === 'number' && downloads.value > 0) return formato.format(downloads.value);
    const total = releases.value.reduce(
        (suma, release) => suma + release.assets.reduce((parcial, asset) => parcial + asset.downloads, 0),
        0,
    );
    return total > 0 ? formato.format(total) : '—';
});

function scrollA(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

onMounted(() => {
    sistema.value = detectarSistema();
    load();
    loadVersion();
});
</script>

<template>
    <section class="DescargasHero" id="top">
        <div class="Container">
            <motion.div
                class="Copy"
                :initial="{ opacity: 0, y: 24 }"
                :animate="{ opacity: 1, y: 0 }"
                :transition="{ duration: 0.65, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconDownload stroke="2" />
                    Descargas
                </span>
                <h1>Bajá StepLauncher<br>para tu sistema.</h1>
                <p>
                    Instaladores oficiales publicados en GitHub para Windows, macOS y Linux. La versión móvil para
                    Android 15+ está en desarrollo y su APK llegará con la 2.7.
                </p>
                <div class="Buttons">
                    <a
                        v-if="archivoRecomendado && !esAndroidSinApk"
                        class="BtnPrimary"
                        :href="archivoRecomendado.url"
                        target="_blank"
                        rel="noopener"
                    >
                        <IconDownload stroke="2" />
                        Descargar para {{ etiquetaSistema }}
                        <IconArrowRight stroke="2" />
                    </a>
                    <button v-else class="BtnPrimary" type="button" @click="scrollA('android')">
                        <IconBrandAndroid stroke="2" />
                        Ver estado de Android
                        <IconArrowRight stroke="2" />
                    </button>
                    <button class="Btn" type="button" @click="scrollA('stable')">
                        Ver instaladores
                    </button>
                </div>
                <div class="Meta">
                    <span><IconCertificate stroke="2" /> {{ versionTxt }} · {{ canalTxt }}</span>
                    <i></i>
                    <span>Gratis · GPL-3.0</span>
                    <i></i>
                    <span>{{ descargasTxt }} descargas</span>
                </div>
            </motion.div>

            <motion.aside
                class="Desk"
                aria-label="Última versión publicada"
                :initial="{ opacity: 0, y: 30 }"
                :animate="{ opacity: 1, y: 0 }"
                :transition="{ duration: 0.7, delay: 0.12, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <div class="DeskHead">
                    <div class="DeskVersion">
                        <small>Última versión</small>
                        <b>{{ loading ? 'Buscando…' : versionTxt }}</b>
                    </div>
                    <span class="DeskChannel">{{ canalTxt }}</span>
                </div>

                <div class="DeskFile">
                    <span class="DeskFileIcon">
                        <component :is="etiquetaSistema === 'Android' ? IconBrandAndroid : IconDownload" stroke="2" />
                    </span>
                    <div class="DeskFileTxt">
                        <small>{{ esAndroidSinApk ? 'APK todavía no publicado' : `Recomendado para ${etiquetaSistema}` }}</small>
                        <b>{{ archivoRecomendado ? archivoRecomendado.name : 'Sin archivos en este release' }}</b>
                        <span v-if="archivoRecomendado && !esAndroidSinApk">
                            {{ formatSize(archivoRecomendado.size) }} · {{ formato.format(archivoRecomendado.downloads) }} descargas
                        </span>
                        <span v-else>El APK móvil se publicará en GitHub con la versión 2.7.</span>
                    </div>
                </div>

                <div class="DeskPlatforms">
                    <button
                        v-for="plataforma in plataformasPanel"
                        :key="plataforma.key"
                        type="button"
                        class="DeskPlatform"
                        :class="{ on: sistema === plataforma.key }"
                        @click="scrollA(plataforma.key === 'android' ? 'android' : 'stable')"
                    >
                        <component :is="plataforma.icono" stroke="2" />
                        <span>{{ plataforma.label }}</span>
                        <i>{{ grupos[plataforma.key]?.length ?? 0 }}</i>
                    </button>
                </div>

                <div class="DeskFoot">
                    <a href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">
                        <IconBrandGithub stroke="2" />
                        Todos los releases
                        <IconArrowRight stroke="2" />
                    </a>
                    <span><IconFile stroke="2" /> Archivos directos de GitHub</span>
                </div>
            </motion.aside>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.DescargasHero{
    position: relative;
    padding: 10rem 0 4.5rem 0;
    overflow: clip;
    background: #000;
    .Container{
        @include contenedor;
        display: grid;
        grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Copy{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 1.1rem;
        max-width: 36rem;
        .Tag{
            @include etiqueta;
        }
        h1{
            margin: 0;
            font-family: 'Lexend';
            font-size: clamp(2.6rem, 5.2vw, 4.3rem);
            font-weight: 700;
            line-height: .98;
            letter-spacing: -.04em;
            text-wrap: balance;
        }
        p{
            @include texto;
            max-width: 32rem;
        }
        .Buttons{
            display: flex;
            flex-wrap: wrap;
            gap: .55rem;
            margin-top: .25rem;
            a,
            button{
                display: inline-flex;
                justify-content: center;
                align-items: center;
                gap: .45rem;
                padding: .75rem 1.35rem;
                border-radius: 99rem;
                border: 1px solid transparent;
                font-family: inherit;
                font-size: .86rem;
                font-weight: 600;
                text-decoration: none;
                cursor: pointer;
                transition: background 150ms, border-color 150ms, transform 150ms;
                svg{
                    width: 1.05rem;
                    height: 1.05rem;
                }
                &:hover{
                    transform: translateY(-1px);
                }
            }
            .BtnPrimary{
                background: #fff;
                color: #000;
                border-color: #fff;
                &:hover{
                    background: #e6e6e6;
                }
            }
            .Btn{
                background: #ffffff0a;
                color: #fff;
                border-color: #ffffff22;
                &:hover{
                    background: #ffffff16;
                }
            }
        }
        .Meta{
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: .45rem .7rem;
            font-size: .72rem;
            color: #ffffff5e;
            span{
                display: inline-flex;
                align-items: center;
                gap: .35rem;
                svg{
                    width: .95rem;
                    height: .95rem;
                    opacity: .7;
                }
            }
            i{
                width: 3px;
                height: 3px;
                border-radius: 99rem;
                background: #ffffff40;
            }
        }
    }
    .Desk{
        @include tarjeta;
        background: #070708;
        overflow: hidden;
        box-shadow: 0 40px 90px -40px #000;
    }
    .DeskHead{
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.15rem 1.2rem;
        border-bottom: 1px solid #ffffff10;
        .DeskVersion{
            display: flex;
            flex-direction: column;
            gap: .2rem;
            min-width: 0;
            small{
                font-size: .64rem;
                text-transform: uppercase;
                letter-spacing: .11em;
                color: #ffffff52;
            }
            b{
                font-family: 'Lexend';
                font-size: clamp(1.5rem, 3vw, 2.1rem);
                font-weight: 700;
                line-height: 1;
                letter-spacing: -.03em;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
        }
        .DeskChannel{
            padding: .28rem .65rem;
            border-radius: 99rem;
            border: 1px solid #ffffff1c;
            background: #ffffff07;
            font-size: .64rem;
            font-weight: 600;
            color: #ffffff8c;
            white-space: nowrap;
            flex-shrink: 0;
        }
    }
    .DeskFile{
        display: flex;
        align-items: flex-start;
        gap: .8rem;
        margin: 1rem 1.2rem 0 1.2rem;
        padding: .9rem;
        border: 1px solid #ffffff12;
        border-radius: .8rem;
        background: #ffffff05;
        .DeskFileIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.35rem;
            height: 2.35rem;
            border-radius: .6rem;
            border: 1px solid #ffffff16;
            background: #ffffff08;
            flex-shrink: 0;
            svg{
                width: 1.15rem;
                height: 1.15rem;
                opacity: .88;
            }
        }
        .DeskFileTxt{
            display: flex;
            flex-direction: column;
            gap: .18rem;
            min-width: 0;
            small{
                font-size: .62rem;
                text-transform: uppercase;
                letter-spacing: .1em;
                color: #ffffff52;
            }
            b{
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: .8rem;
                font-weight: 600;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            span{
                font-size: .7rem;
                color: #ffffff66;
            }
        }
    }
    .DeskPlatforms{
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: .5rem;
        padding: 1rem 1.2rem 0 1.2rem;
    }
    .DeskPlatform{
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: .35rem;
        padding: .75rem .35rem;
        border: 1px solid #ffffff12;
        border-radius: .7rem;
        background: #ffffff04;
        color: #ffffffa8;
        font-family: inherit;
        font-size: .7rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 150ms, border-color 150ms, color 150ms;
        svg{
            width: 1.2rem;
            height: 1.2rem;
            opacity: .85;
        }
        i{
            font-style: normal;
            font-size: .62rem;
            color: #ffffff52;
        }
        &:hover{
            background: #ffffff09;
            color: #fff;
        }
        &.on{
            border-color: #ffffff2a;
            background: #ffffff0d;
            color: #fff;
            i{
                color: #ffffff8c;
            }
        }
    }
    .DeskFoot{
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: .5rem 1rem;
        padding: 1.1rem 1.2rem 1.2rem 1.2rem;
        a{
            display: inline-flex;
            align-items: center;
            gap: .4rem;
            font-size: .78rem;
            font-weight: 600;
            color: #ffffffb8;
            text-decoration: none;
            transition: color 150ms, gap 150ms;
            svg{
                width: 1rem;
                height: 1rem;
            }
            &:hover{
                color: #fff;
                gap: .55rem;
            }
        }
        span{
            display: inline-flex;
            align-items: center;
            gap: .35rem;
            font-size: .68rem;
            color: #ffffff4f;
            svg{
                width: .95rem;
                height: .95rem;
                opacity: .7;
            }
        }
    }
}
@include movil(1000px){
    .DescargasHero{
        padding-top: 8.5rem;
        .Container{
            grid-template-columns: 1fr;
        }
        .Copy{
            max-width: 38rem;
        }
        .Desk{
            width: 100%;
            max-width: 38rem;
        }
    }
}
@include movil(600px){
    .DescargasHero{
        padding: 7.5rem 0 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
        }
        .Copy{
            h1{
                font-size: clamp(2.2rem, 11vw, 3rem);
            }
            .Buttons{
                flex-direction: column;
                align-items: stretch;
                width: 100%;
                a,
                button{
                    width: 100%;
                }
            }
        }
        .DeskHead,
        .DeskFoot{
            padding-left: .95rem;
            padding-right: .95rem;
        }
        .DeskFile{
            margin-left: .95rem;
            margin-right: .95rem;
        }
        .DeskPlatforms{
            grid-template-columns: repeat(2, minmax(0, 1fr));
            padding-left: .95rem;
            padding-right: .95rem;
        }
        .DeskPlatform{
            flex-direction: row;
            justify-content: center;
            padding: .65rem .5rem;
            i{
                margin-left: auto;
            }
        }
    }
}
</style>
