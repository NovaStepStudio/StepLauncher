<script setup lang="ts">
import {
    IconArrowRight,
    IconBox,
    IconCopy,
    IconFolder,
    IconSettings,
    IconShieldCheck,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';
import CapturaCarrusel from './CapturaCarrusel.vue';
import { useParallax } from '../Composables/useParallax';
import decoAlex from '../../../assets/decorations/Alex.png';
const { objetivo, y: imagenY } = useParallax(20);
</script>

<template>
    <section ref="objetivo" class="Instances" id="instances" v-reveal>
        <div class="Container">
            <div class="Head">
                <span class="Tag">
                    <IconBox stroke="2" />
                    Instancias
                </span>
                <h2>Un perfil para cada forma de jugar.</h2>
                <p>Cada instancia tiene su versión, su configuración y su carpeta propia. Jugá vanilla, con mods o con snapshots sin que se pisen entre sí.</p>
            </div>

            <div class="Split">
                <div class="Points">
                    <div class="Point">
                        <span class="PointIcon"><IconSettings stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Global + instancias</b>
                            <small>El modo global comparte versiones y descargas; cada instancia guarda lo suyo: RAM, Java, resolución y argumentos.</small>
                        </div>
                    </div>
                    <div class="Point">
                        <span class="PointIcon"><IconCopy stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Cloná y organizá</b>
                            <small>Duplicá una instancia entera, agrupá por tags y marcá tus favoritas para tenerlas siempre a mano.</small>
                        </div>
                    </div>
                    <div class="Point">
                        <span class="PointIcon"><IconShieldCheck stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Verificá y respaldá</b>
                            <small>Comprobá los archivos de la instancia y creá respaldos cuando quieras, sin salir del launcher.</small>
                        </div>
                    </div>
                    <div class="Point">
                        <span class="PointIcon"><IconFolder stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Todo en su carpeta</b>
                            <small>Mods, configuraciones, mundos y capturas quedan aislados en la carpeta de cada perfil.</small>
                        </div>
                    </div>
                    <RouterLink class="Link" to="/docs/instancias">
                        Leer sobre instancias
                        <IconArrowRight stroke="2" />
                    </RouterLink>
                </div>

                <motion.div class="Media" :style="{ y: imagenY }">
                    <img class="Deco" :src="decoAlex" alt="" aria-hidden="true" loading="lazy" decoding="async">
                    <CapturaCarrusel dominio="Instances" alt="Panel de instancias de StepLauncher" />
                    <div class="FloatCard">
                        <div class="FloatHead">
                            <span class="FloatDot"></span>
                            <b>Vanilla 1.21.1</b>
                            <small>Activa</small>
                        </div>
                        <div class="FloatRows">
                            <span>Java 21</span>
                            <i></i>
                            <span>4 GB RAM</span>
                            <i></i>
                            <span>Sin mods</span>
                        </div>
                    </div>
                </motion.div>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.Instances{
    @include seccion;
    background: #000;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 2.4rem;
    }
    .Head{
        @include cabecera;
    }
    .Split{
        display: grid;
        grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Points{
        display: flex;
        flex-direction: column;
        gap: .65rem;
    }
    .Point{
        display: flex;
        align-items: flex-start;
        gap: .7rem;
        padding: .8rem .9rem;
        border: 1px solid #ffffff10;
        border-radius: .75rem;
        background: #ffffff05;
        transition: background 160ms, border-color 160ms;
        &:hover{
            background: #ffffff09;
            border-color: #ffffff1e;
        }
        .PointIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2rem;
            height: 2rem;
            border-radius: .5rem;
            border: 1px solid #ffffff14;
            background: #ffffff08;
            flex-shrink: 0;
            svg{
                width: 1rem;
                height: 1rem;
                opacity: .82;
            }
        }
        .PointTxt{
            display: flex;
            flex-direction: column;
            gap: .15rem;
            b{
                font-family: 'Lexend';
                font-size: .84rem;
                font-weight: 600;
            }
            small{
                font-size: .74rem;
                line-height: 1.55;
                color: #ffffff7a;
            }
        }
    }
    .Link{
        display: inline-flex;
        align-items: center;
        gap: .4rem;
        margin-top: .25rem;
        padding: .6rem .2rem;
        font-size: .8rem;
        font-weight: 600;
        color: #ffffffa8;
        text-decoration: none;
        transition: color 150ms, gap 150ms;
        svg{
            width: 1rem;
            height: 1rem;
        }
        &:hover{
            color: #fff;
            gap: .6rem;
        }
    }
    .Media{
        position: relative;
        min-width: 0;
    }
    .Deco{
        position: absolute;
        right: -1.5rem;
        bottom: -2.5rem;
        height: 15rem;
        width: auto;
        opacity: .85;
        pointer-events: none;
        user-select: none;
        filter: drop-shadow(0 0 1rem #000);
        z-index: 3;
    }
    .FloatCard{
        position: absolute;
        left: -1.2rem;
        bottom: 1.5rem;
        display: flex;
        flex-direction: column;
        gap: .4rem;
        padding: .65rem .8rem;
        border: 1px solid #ffffff22;
        border-radius: .65rem;
        background: #0b0b0de6;
        backdrop-filter: blur(12px);
        box-shadow: 0 18px 40px -18px #000;
        z-index: 2;
        .FloatHead{
            display: flex;
            align-items: center;
            gap: .4rem;
            b{
                font-family: 'Lexend';
                font-size: .72rem;
                font-weight: 600;
            }
            small{
                margin-left: auto;
                font-size: .58rem;
                color: #7ee787;
            }
        }
        .FloatDot{
            width: .4rem;
            height: .4rem;
            border-radius: 99rem;
            background: #7ee787;
            box-shadow: 0 0 0 3px #7ee7871a;
        }
        .FloatRows{
            display: flex;
            align-items: center;
            gap: .4rem;
            font-size: .62rem;
            color: #ffffff70;
            i{
                width: 2px;
                height: 2px;
                border-radius: 99rem;
                background: #ffffff4d;
            }
        }
    }
}
@include movil(1000px){
    .Instances{
        .Split{
            grid-template-columns: 1fr;
        }
        .Media{
            order: -1;
        }
        .Deco{
            height: 10rem;
            right: -1rem;
            bottom: -1.5rem;
            opacity: .55;
        }
        .FloatCard{
            left: .6rem;
            bottom: .6rem;
        }
    }
}
@include movil(600px){
    .Instances{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.8rem;
        }
        .Point{
            padding: .7rem;
        }
        .Deco{
            display: none;
        }
        .FloatCard{
            position: static;
            margin-top: .6rem;
            backdrop-filter: none;
        }
    }
}
</style>
