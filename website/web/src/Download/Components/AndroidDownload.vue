<script setup lang="ts">
import { computed, onMounted } from 'vue';
import {
    IconAlertTriangle,
    IconArrowUpRight,
    IconBrandAndroid,
    IconBrandGithub,
    IconCalendar,
    IconDeviceMobile,
    IconDownload,
    IconFile,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';
import CapturaCarrusel from '../../Home/Components/CapturaCarrusel.vue';
import {
    formatDate,
    formatSize,
    platformOf,
    useReleases,
    type GithubRelease,
    type ReleaseAsset,
} from '@/Common/Composables/useReleases';

const { releases, loading, load } = useReleases();

interface ApkEncontrado {
    release: GithubRelease;
    assets: ReleaseAsset[];
}

// Busca el primer release publicable con archivos Android: manda el estable
// (cuando salga la 2.7 con el APK) y, si no hay, la previa más nueva que lo traiga.
const encontrado = computed<ApkEncontrado | null>(() => {
    const candidatos = releases.value
        .filter((r) => !r.draft)
        .map((release) => ({ release, assets: release.assets.filter((a) => platformOf(a.name) === 'android') }))
        .filter((c) => c.assets.length > 0);
    if (candidatos.length === 0) return null;
    return candidatos.find((c) => !c.release.prerelease) ?? candidatos[0] ?? null;
});

const apkPrincipal = computed(() => encontrado.value?.assets[0] ?? null);
const formato = new Intl.NumberFormat('es-AR');

onMounted(() => load());
</script>

<template>
    <section class="AndroidDownload" id="android">
        <div class="Container">
            <motion.div
                class="Copy"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconBrandAndroid stroke="2" />
                    Android 15+
                </span>
                <h2>También en tu celular.</h2>
                <p>
                    La misma interfaz de StepLauncher en el teléfono, en horizontal. El APK se publicará en GitHub
                    junto con la versión 2.7.
                </p>

                <div class="Warning" role="note">
                    <span class="WarningIcon"><IconAlertTriangle stroke="2" /></span>
                    <div class="WarningTxt">
                        <b>Versión móvil en desarrollo</b>
                        <p>
                            Puede tener errores, cierres inesperados o diferencias con la versión de escritorio.
                            Si la probás, esperá fallas y reportalas en GitHub o Discord.
                        </p>
                    </div>
                </div>

                <div class="ApkBox" aria-live="polite">
                    <template v-if="encontrado && apkPrincipal">
                        <div class="ApkHead">
                            <span class="ApkState">APK disponible · {{ encontrado.release.tag }}</span>
                            <span class="ApkDate"><IconCalendar stroke="2" /> {{ formatDate(encontrado.release.publishedAt) }}</span>
                        </div>
                        <div class="ApkFiles">
                            <a
                                v-for="asset in encontrado.assets"
                                :key="asset.url"
                                class="ApkFile"
                                :href="asset.url"
                                target="_blank"
                                rel="noopener"
                            >
                                <span class="ApkFileIcon"><IconFile stroke="2" /></span>
                                <span class="ApkFileTxt">
                                    <b>{{ asset.name }}</b>
                                    <small>{{ formatSize(asset.size) }} · {{ formato.format(asset.downloads) }} descargas</small>
                                </span>
                                <IconDownload stroke="2" />
                            </a>
                        </div>
                    </template>
                    <template v-else>
                        <div class="ApkHead">
                            <span class="ApkState pending">APK en camino · versión 2.7</span>
                            <span class="ApkDate">{{ loading ? 'Buscando en GitHub…' : 'Se publicará en GitHub' }}</span>
                        </div>
                        <p class="ApkPending">
                            Todavía no hay un instalador Android en los releases. Cuando salga la 2.7, el APK va a
                            aparecer acá automáticamente, directo desde GitHub.
                        </p>
                        <a class="ApkButton disabled" href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">
                            <IconBrandAndroid stroke="2" />
                            Esperando el APK de la 2.7
                            <IconArrowUpRight stroke="2" />
                        </a>
                    </template>
                </div>

                <div class="Reqs">
                    <span><IconDeviceMobile stroke="2" /> Android 15 o superior (API 35)</span>
                    <span><IconBrandAndroid stroke="2" /> Arranque en horizontal</span>
                    <span><IconBrandGithub stroke="2" /> Descarga desde GitHub</span>
                </div>
            </motion.div>

            <motion.div
                class="Media"
                :initial="{ opacity: 0, y: 28 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.65, delay: 0.08, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <div class="Device">
                    <span class="Island" aria-hidden="true"></span>
                    <div class="Screen">
                        <CapturaCarrusel plano dominio="Android" alt="StepLauncher en un celular Android en horizontal" />
                    </div>
                </div>
                <p class="Caption">
                    {{ encontrado ? `APK ${encontrado.release.tag} en GitHub` : 'Captura real de StepLauncher en Android' }}
                </p>
            </motion.div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.AndroidDownload{
    @include seccion;
    scroll-margin-top: 6rem;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: grid;
        grid-template-columns: minmax(0, .98fr) minmax(0, 1.02fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Copy{
        @include cabecera;
        max-width: 40rem;
        .Warning{
            display: flex;
            align-items: flex-start;
            gap: .75rem;
            width: 100%;
            margin-top: .35rem;
            padding: .95rem 1rem;
            border: 1px solid #7ee78733;
            border-radius: .85rem;
            background: #7ee78708;
            box-sizing: border-box;
            .WarningIcon{
                display: flex;
                justify-content: center;
                align-items: center;
                width: 2.1rem;
                height: 2.1rem;
                border-radius: .55rem;
                border: 1px solid #7ee78733;
                background: #7ee78712;
                color: #7ee787;
                flex-shrink: 0;
                svg{
                    width: 1.1rem;
                    height: 1.1rem;
                }
            }
            .WarningTxt{
                display: flex;
                flex-direction: column;
                gap: .25rem;
                b{
                    font-family: 'Lexend';
                    font-size: .86rem;
                    font-weight: 600;
                    color: #7ee787;
                }
                p{
                    margin: 0;
                    font-size: .78rem;
                    line-height: 1.6;
                    color: #ffffffa8;
                }
            }
        }
        .ApkBox{
            @include tarjeta;
            width: 100%;
            margin-top: .35rem;
            padding: 1rem;
            background: #070708;
            box-sizing: border-box;
        }
        .ApkHead{
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: .45rem .9rem;
            margin-bottom: .8rem;
            .ApkState{
                display: inline-flex;
                align-items: center;
                gap: .4rem;
                padding: .3rem .65rem;
                border-radius: 99rem;
                background: #fff;
                color: #000;
                font-family: 'Lexend';
                font-size: .66rem;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: .05em;
                &.pending{
                    border: 1px solid #ffffff22;
                    background: #ffffff08;
                    color: #ffffffa8;
                }
            }
            .ApkDate{
                display: inline-flex;
                align-items: center;
                gap: .35rem;
                font-size: .7rem;
                color: #ffffff66;
                svg{
                    width: .95rem;
                    height: .95rem;
                    opacity: .7;
                }
            }
        }
        .ApkFiles{
            display: flex;
            flex-direction: column;
            gap: .5rem;
        }
        .ApkFile{
            display: flex;
            align-items: center;
            gap: .75rem;
            padding: .75rem .8rem;
            border: 1px solid #ffffff14;
            border-radius: .7rem;
            background: #ffffff06;
            color: #fff;
            text-decoration: none;
            transition: background 150ms, border-color 150ms, transform 150ms;
            .ApkFileIcon{
                display: flex;
                justify-content: center;
                align-items: center;
                width: 2.1rem;
                height: 2.1rem;
                border-radius: .55rem;
                border: 1px solid #ffffff16;
                background: #ffffff08;
                flex-shrink: 0;
                svg{
                    width: 1.05rem;
                    height: 1.05rem;
                    opacity: .85;
                }
            }
            .ApkFileTxt{
                display: flex;
                flex-direction: column;
                gap: .15rem;
                min-width: 0;
                flex: 1;
                b{
                    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                    font-size: .78rem;
                    font-weight: 600;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                small{
                    font-size: .68rem;
                    color: #ffffff66;
                }
            }
            > svg{
                width: 1.05rem;
                height: 1.05rem;
                opacity: .7;
                flex-shrink: 0;
            }
            &:hover{
                background: #ffffff0b;
                border-color: #ffffff24;
                transform: translateY(-1px);
            }
        }
        .ApkPending{
            margin: 0 0 .9rem 0;
            font-size: .8rem;
            line-height: 1.65;
            color: #ffffff8c;
        }
        .ApkButton{
            display: inline-flex;
            justify-content: center;
            align-items: center;
            gap: .45rem;
            padding: .7rem 1.2rem;
            border-radius: 99rem;
            border: 1px dashed #ffffff2b;
            background: #ffffff07;
            color: #ffffffb8;
            font-size: .82rem;
            font-weight: 600;
            text-decoration: none;
            transition: background 150ms, color 150ms;
            svg{
                width: 1.05rem;
                height: 1.05rem;
            }
            &:hover{
                background: #ffffff10;
                color: #fff;
            }
        }
        .Reqs{
            display: flex;
            flex-wrap: wrap;
            gap: .45rem .7rem;
            margin-top: .2rem;
            font-size: .72rem;
            color: #ffffff66;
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
        }
    }
    .Media{
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: .8rem;
        min-width: 0;
    }
    .Device{
        position: relative;
        width: 100%;
        max-width: 36rem;
        padding: .42rem;
        border-radius: 1.7rem;
        border: 1px solid #ffffff26;
        background: #0a0a0c;
        box-shadow: 0 42px 84px -36px #000, 0 0 0 1px #ffffff07 inset;
        &::before,
        &::after{
            content: '';
            position: absolute;
            top: -.18rem;
            height: .28rem;
            border-radius: 99rem 99rem 0 0;
            background: #2a2a2e;
        }
        &::before{
            left: 18%;
            width: 3.2rem;
        }
        &::after{
            left: calc(18% + 3.7rem);
            width: 1.7rem;
        }
    }
    .Island{
        position: absolute;
        top: 50%;
        left: .82rem;
        transform: translateY(-50%);
        width: .38rem;
        height: .38rem;
        border-radius: 99rem;
        background: #000;
        border: 1px solid #ffffff1a;
        box-shadow: inset 0 0 0 2px #101318;
        z-index: 2;
    }
    .Screen{
        border-radius: 1.35rem;
        border: 1px solid #ffffff0d;
        background: #000;
        overflow: hidden;
        aspect-ratio: 20 / 9;
    }
    .Caption{
        margin: 0;
        font-size: .7rem;
        color: #ffffff52;
        text-align: center;
    }
}
@include movil(1000px){
    .AndroidDownload{
        .Container{
            grid-template-columns: 1fr;
        }
        .Media{
            order: -1;
        }
    }
}
@include movil(600px){
    .AndroidDownload{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 2rem;
        }
        .Copy{
            .Warning{
                padding: .85rem;
            }
            .ApkBox{
                padding: .85rem;
            }
            .ApkButton{
                width: 100%;
            }
        }
        .Device{
            padding: .34rem;
            border-radius: 1.3rem;
        }
        .Screen{
            border-radius: 1rem;
        }
        .Island{
            left: .62rem;
            width: .3rem;
            height: .3rem;
        }
    }
}
</style>
