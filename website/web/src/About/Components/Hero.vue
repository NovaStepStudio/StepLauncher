<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { IconArrowRight, IconBrandAndroid, IconBrandApple, IconBrandGithub, IconBrandWindows, IconCertificate, IconDownload, IconStar, IconTerminal2 } from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { useReleases } from '@/Common/Composables/useReleases';
import { useVersion } from '@/Common/Composables/useVersion';
import { capturaEn } from '@/Common/Composables/capturas';

const captura = capturaEn('MainMenu', 0);
const { repo, downloads, main, load } = useReleases();
const { version, load: loadVersion } = useVersion();

const formato = new Intl.NumberFormat('es-AR');
const versionTxt = computed(() => main.value?.tag ?? (version.value || '—'));
const descargasTxt = computed(() =>
    typeof downloads.value === 'number' && downloads.value > 0 ? formato.format(downloads.value) : '—',
);
const estrellasTxt = computed(() => (repo.value.stars > 0 ? formato.format(repo.value.stars) : '—'));

onMounted(() => {
    load();
    loadVersion();
});
</script>

<template>
    <section class="AcercaHero">
        <div class="Container">
            <motion.div
                class="Copy"
                :initial="{ opacity: 0, y: 26 }"
                :animate="{ opacity: 1, y: 0 }"
                :transition="{ duration: 0.65, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconCertificate stroke="2" />
                    Acerca de · NovaStepStudio
                </span>
                <h1>Un launcher pensado para jugar, no para pelear con la interfaz.</h1>
                <p>
                    StepLauncher junta descarga oficial de Minecraft, instancias, mods, cuentas y personalización en
                    una sola app nativa y gratuita. Sin launchers pesados ni diez programas dando vueltas.
                </p>
                <div class="Buttons">
                    <RouterLink class="BtnPrimary" to="/download">
                        <IconDownload stroke="2" />
                        Descargar StepLauncher
                        <IconArrowRight stroke="2" />
                    </RouterLink>
                    <a class="Btn" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                        <IconBrandGithub stroke="2" />
                        Ver código
                    </a>
                </div>
                <div class="Stats">
                    <div class="Stat">
                        <b>{{ versionTxt }}</b>
                        <small>última versión</small>
                    </div>
                    <div class="Stat">
                        <b>{{ descargasTxt }}</b>
                        <small>descargas en GitHub</small>
                    </div>
                    <div class="Stat">
                        <b><IconStar stroke="2" /> {{ estrellasTxt }}</b>
                        <small>estrellas del repo</small>
                    </div>
                    <div class="Stat">
                        <b>GPL-3.0</b>
                        <small>licencia abierta</small>
                    </div>
                </div>
                <div class="Platforms">
                    <span><IconBrandWindows stroke="2" /> Windows</span>
                    <span><IconBrandApple stroke="2" /> macOS</span>
                    <span><IconTerminal2 stroke="2" /> Linux</span>
                    <span class="Android"><IconBrandAndroid stroke="2" /> Android 15+ <i>en desarrollo</i></span>
                </div>
            </motion.div>

            <motion.figure
                class="Shot"
                :initial="{ opacity: 0, y: 34 }"
                :animate="{ opacity: 1, y: 0 }"
                :transition="{ duration: 0.75, delay: 0.12, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <img :src="captura" alt="Menú principal de StepLauncher en el escritorio" loading="eager" decoding="async" fetchpriority="high">
                <figcaption>
                    <span>Así se ve el launcher</span>
                    <b>Instancias, mods y novedades en un solo lugar</b>
                </figcaption>
            </motion.figure>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.AcercaHero{
    position: relative;
    padding: 10rem 0 4.5rem 0;
    overflow: clip;
    background: #000;
    .Container{
        @include contenedor;
        display: grid;
        grid-template-columns: minmax(0, 1.02fr) minmax(0, .98fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Copy{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 1.1rem;
        max-width: 38rem;
        .Tag{
            @include etiqueta;
        }
        h1{
            margin: 0;
            font-family: 'Lexend';
            font-size: clamp(2.35rem, 4.8vw, 4rem);
            font-weight: 700;
            line-height: 1.02;
            letter-spacing: -.04em;
            text-wrap: balance;
        }
        p{
            @include texto;
            max-width: 33rem;
        }
        .Buttons{
            display: flex;
            flex-wrap: wrap;
            gap: .55rem;
            margin-top: .25rem;
            a{
                display: inline-flex;
                justify-content: center;
                align-items: center;
                gap: .45rem;
                padding: .75rem 1.35rem;
                border-radius: 99rem;
                border: 1px solid transparent;
                font-size: .86rem;
                font-weight: 600;
                text-decoration: none;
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
        .Stats{
            display: flex;
            flex-wrap: wrap;
            gap: 1.4rem 2rem;
            margin-top: .55rem;
            padding-top: 1.2rem;
            border-top: 1px solid #ffffff12;
            .Stat{
                display: flex;
                flex-direction: column;
                gap: .2rem;
                b{
                    display: inline-flex;
                    align-items: center;
                    gap: .3rem;
                    font-family: 'Lexend';
                    font-size: 1.05rem;
                    font-weight: 600;
                    line-height: 1;
                    svg{
                        width: 1rem;
                        height: 1rem;
                        opacity: .75;
                    }
                }
                small{
                    font-size: .66rem;
                    color: #ffffff5e;
                }
            }
        }
        .Platforms{
            display: flex;
            flex-wrap: wrap;
            gap: .45rem .7rem;
            span{
                display: inline-flex;
                align-items: center;
                gap: .35rem;
                padding: .32rem .65rem;
                border: 1px solid #ffffff16;
                border-radius: 99rem;
                background: #ffffff06;
                font-size: .72rem;
                color: #ffffffa8;
                svg{
                    width: .95rem;
                    height: .95rem;
                    opacity: .8;
                }
                i{
                    font-style: normal;
                    font-size: .58rem;
                    text-transform: uppercase;
                    letter-spacing: .06em;
                    color: #7ee787c7;
                }
                &.Android{
                    color: #7ee787c4;
                    border-color: #7ee7872b;
                }
            }
        }
    }
    .Shot{
        margin: 0;
        min-width: 0;
        img{
            display: block;
            width: 100%;
            height: auto;
            border-radius: .85rem;
            border: 1px solid #ffffff1c;
            background: #000;
            box-shadow: 0 42px 90px -38px #000;
        }
        figcaption{
            display: flex;
            flex-wrap: wrap;
            align-items: baseline;
            gap: .35rem .8rem;
            padding-top: .75rem;
            span{
                font-size: .72rem;
                color: #ffffff52;
            }
            b{
                font-family: 'Lexend';
                font-size: .76rem;
                font-weight: 600;
                color: #ffffffa8;
            }
        }
    }
}
@include movil(1000px){
    .AcercaHero{
        padding-top: 8.5rem;
        .Container{
            grid-template-columns: 1fr;
        }
        .Copy{
            max-width: 40rem;
        }
    }
}
@include movil(600px){
    .AcercaHero{
        padding: 7.5rem 0 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 2rem;
        }
        .Copy{
            h1{
                font-size: clamp(2rem, 10vw, 2.8rem);
            }
            .Buttons{
                flex-direction: column;
                align-items: stretch;
                width: 100%;
                a{
                    width: 100%;
                }
            }
            .Stats{
                gap: 1rem 1.4rem;
            }
        }
    }
}
</style>
