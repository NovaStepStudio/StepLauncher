<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { IconArrowRight, IconBrandGithub, IconDownload, IconGitFork, IconScale, IconStar } from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { useReleases } from '@/Common/Composables/useReleases';
import decoDragon from '../../../assets/decorations/SSBU_spirit_Ender_Dragon.png';

const { repo, downloads, load } = useReleases();

const formato = new Intl.NumberFormat('es-AR');
const estrellasTxt = computed(() => (repo.value.stars > 0 ? formato.format(repo.value.stars) : '—'));
const forksTxt = computed(() => (repo.value.forks > 0 ? formato.format(repo.value.forks) : '—'));
const descargasTxt = computed(() =>
    typeof downloads.value === 'number' && downloads.value > 0 ? formato.format(downloads.value) : '—',
);

onMounted(() => load());
</script>

<template>
    <section class="Studio">
        <div class="Container">
            <motion.div
                class="Panel"
                :initial="{ opacity: 0, y: 28 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.65, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <img class="Deco" :src="decoDragon" alt="" aria-hidden="true" loading="lazy" decoding="async">

                <div class="Copy">
                    <span class="Tag">
                        <IconScale stroke="2" />
                        NovaStepStudio
                    </span>
                    <h2>Hecho por NovaStepStudio, a la vista de todos.</h2>
                    <p>
                        StepLauncher es gratis y open source bajo licencia GPL-3.0. El código, los releases y el
                        roadmap están en GitHub: podés leerlos, compilarlos y abrir un issue cuando algo no cierre.
                    </p>
                    <div class="Buttons">
                        <a class="BtnPrimary" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                            <IconBrandGithub stroke="2" />
                            Ver en GitHub
                            <IconArrowRight stroke="2" />
                        </a>
                        <RouterLink class="Btn" to="/download">
                            <IconDownload stroke="2" />
                            Descargar
                        </RouterLink>
                    </div>
                </div>

                <div class="Stats">
                    <div class="Stat">
                        <span class="StatIcon"><IconDownload stroke="2" /></span>
                        <div class="StatTxt">
                            <b>{{ descargasTxt }}</b>
                            <small>descargas totales</small>
                        </div>
                    </div>
                    <div class="Stat">
                        <span class="StatIcon"><IconStar stroke="2" /></span>
                        <div class="StatTxt">
                            <b>{{ estrellasTxt }}</b>
                            <small>estrellas en GitHub</small>
                        </div>
                    </div>
                    <div class="Stat">
                        <span class="StatIcon"><IconGitFork stroke="2" /></span>
                        <div class="StatTxt">
                            <b>{{ forksTxt }}</b>
                            <small>forks del repo</small>
                        </div>
                    </div>
                    <div class="Stat">
                        <span class="StatIcon"><IconScale stroke="2" /></span>
                        <div class="StatTxt">
                            <b>GPL-3.0</b>
                            <small>licencia del proyecto</small>
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Studio{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
    }
    .Panel{
        @include tarjeta;
        position: relative;
        display: grid;
        grid-template-columns: minmax(0, 1.25fr) minmax(0, .75fr);
        gap: clamp(2rem, 5vw, 4rem);
        padding: clamp(1.6rem, 4vw, 2.8rem);
        background: #070708;
        overflow: hidden;
        box-sizing: border-box;
    }
    .Deco{
        position: absolute;
        right: -1rem;
        bottom: -2.5rem;
        height: 13rem;
        width: auto;
        opacity: .5;
        pointer-events: none;
        user-select: none;
        filter: drop-shadow(0 0 1rem #000);
    }
    .Copy{
        @include cabecera;
        position: relative;
        z-index: 1;
        max-width: 36rem;
        .Buttons{
            display: flex;
            flex-wrap: wrap;
            gap: .55rem;
            margin-top: .35rem;
            a{
                display: inline-flex;
                justify-content: center;
                align-items: center;
                gap: .45rem;
                padding: .7rem 1.3rem;
                border-radius: 99rem;
                border: 1px solid transparent;
                font-size: .84rem;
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
    }
    .Stats{
        position: relative;
        z-index: 1;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: .7rem;
        align-content: center;
        .Stat{
            display: flex;
            align-items: center;
            gap: .65rem;
            padding: .85rem .9rem;
            border: 1px solid #ffffff12;
            border-radius: .75rem;
            background: #ffffff05;
            min-width: 0;
            .StatIcon{
                display: flex;
                justify-content: center;
                align-items: center;
                width: 2.05rem;
                height: 2.05rem;
                border-radius: .55rem;
                border: 1px solid #ffffff14;
                background: #ffffff08;
                flex-shrink: 0;
                svg{
                    width: 1.02rem;
                    height: 1.02rem;
                    opacity: .85;
                }
            }
            .StatTxt{
                display: flex;
                flex-direction: column;
                gap: .12rem;
                min-width: 0;
                b{
                    font-family: 'Lexend';
                    font-size: 1rem;
                    font-weight: 700;
                    line-height: 1;
                    letter-spacing: -.02em;
                    white-space: nowrap;
                }
                small{
                    font-size: .64rem;
                    color: #ffffff5e;
                }
            }
        }
    }
}
@include movil(1000px){
    .Studio{
        .Panel{
            grid-template-columns: 1fr;
        }
        .Deco{
            height: 10rem;
            opacity: .32;
        }
    }
}
@include movil(600px){
    .Studio{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
        }
        .Panel{
            padding: 1.3rem 1.1rem;
        }
        .Copy .Buttons{
            flex-direction: column;
            align-items: stretch;
            width: 100%;
            a{
                width: 100%;
            }
        }
        .Stats{
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }
}
</style>
