<script setup lang="ts">
import { IconBrandGolang, IconBrandVue, IconCpu, IconPackage, IconTerminal2, IconTool } from '@tabler/icons-vue';
import { motion } from 'motion-v';

const comandos = [
    'git clone https://github.com/NovaStepStudio/StepLauncher.git',
    'cd StepLauncher/launcher',
    '# desarrollo',
    'wails3 dev',
    '# compilar',
    'wails3 build',
];
</script>

<template>
    <section class="Stack">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconTool stroke="2" />
                    Tecnología
                </span>
                <h2>Nativo por dentro, moderno por fuera.</h2>
                <p>Backend en Go con Wails v3 y frontend en Vue 3 + TypeScript: potencia sin el peso de Electron.</p>
            </motion.div>

            <div class="Grid">
                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 22 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><IconBrandGolang stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Go</b>
                        <small>Descargas concurrentes, lanzamiento y verificación en el backend.</small>
                    </div>
                    <span class="CardTag">Backend</span>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 22 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, delay: 0.06, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><IconCpu stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Wails v3</b>
                        <small>App de escritorio nativa con el WebView del sistema, sin Electron de por medio.</small>
                    </div>
                    <span class="CardTag">Escritorio</span>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 22 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, delay: 0.12, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><IconBrandVue stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Vue 3 + TypeScript</b>
                        <small>Interfaz por dominios, rápida y personalizable hasta el último píxel.</small>
                    </div>
                    <span class="CardTag">Frontend</span>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 22 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, delay: 0.18, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><IconPackage stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Vite + Bun</b>
                        <small>Builds veloces para Windows, Linux y macOS.</small>
                    </div>
                    <span class="CardTag">Tooling</span>
                </motion.article>
            </div>

            <motion.div
                class="Code"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <div class="CodeHead">
                    <IconTerminal2 stroke="2" />
                    <span>Correrlo desde el código</span>
                    <small>wails3 dev para probar · wails3 build para compilar</small>
                </div>
                <div class="CodeBody">
                    <span v-for="(linea, i) in comandos" :key="linea">
                        <em>{{ i + 1 }}</em>
                        <code :class="{ Comentario: linea.startsWith('#') }">{{ linea }}</code>
                    </span>
                </div>
            </motion.div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Stack{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 2rem;
    }
    .Head{
        @include cabecera;
        max-width: 44rem;
    }
    .Grid{
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: .85rem;
    }
    .Card{
        @include tarjeta;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .85rem;
        padding: 1.1rem;
        background: #ffffff04;
        transition: background 160ms, border-color 160ms, transform 160ms;
        &:hover{
            background: #ffffff08;
            border-color: #ffffff20;
            transform: translateY(-2px);
        }
        .CardIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.35rem;
            height: 2.35rem;
            border-radius: .6rem;
            border: 1px solid #ffffff16;
            background: #ffffff08;
            svg{
                width: 1.15rem;
                height: 1.15rem;
                opacity: .88;
            }
        }
        .CardTxt{
            display: flex;
            flex-direction: column;
            gap: .3rem;
            b{
                font-family: 'Lexend';
                font-size: .94rem;
                font-weight: 600;
            }
            small{
                font-size: .78rem;
                line-height: 1.6;
                color: #ffffff78;
            }
        }
        .CardTag{
            margin-top: auto;
            padding-top: .3rem;
            font-size: .62rem;
            text-transform: uppercase;
            letter-spacing: .09em;
            color: #ffffff52;
        }
    }
    .Code{
        @include tarjeta;
        background: #070708;
        overflow: hidden;
        max-width: 46rem;
    }
    .CodeHead{
        display: flex;
        align-items: center;
        gap: .45rem;
        padding: .7rem .9rem;
        border-bottom: 1px solid #ffffff10;
        font-size: .68rem;
        text-transform: uppercase;
        letter-spacing: .1em;
        color: #ffffff8c;
        svg{
            width: .95rem;
            height: .95rem;
            opacity: .75;
        }
        small{
            margin-left: auto;
            font-size: .64rem;
            letter-spacing: .02em;
            text-transform: none;
            color: #ffffff52;
        }
    }
    .CodeBody{
        display: flex;
        flex-direction: column;
        gap: .08rem;
        padding: .85rem .95rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        span{
            display: flex;
            align-items: baseline;
            gap: .75rem;
            font-size: .76rem;
            line-height: 1.7;
            white-space: nowrap;
            overflow-x: auto;
            scrollbar-width: none;
            &::-webkit-scrollbar{
                display: none;
            }
            em{
                font-style: normal;
                color: #ffffff2e;
                user-select: none;
            }
            code{
                color: #ffffffa6;
                &.Comentario{
                    color: #ffffff45;
                }
            }
        }
    }
}
@include movil(1000px){
    .Stack{
        .Grid{
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }
}
@include movil(600px){
    .Stack{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.6rem;
        }
        .Grid{
            grid-template-columns: 1fr;
        }
        .CodeHead small{
            display: none;
        }
        .CodeBody span{
            font-size: .68rem;
        }
    }
}
</style>
