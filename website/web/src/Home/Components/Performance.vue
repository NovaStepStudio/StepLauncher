<script setup lang="ts">
import {
    IconAlertTriangle,
    IconArrowRight,
    IconBolt,
    IconDownload,
    IconFileText,
    IconRocket,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';
import CapturaCarrusel from './CapturaCarrusel.vue';
import { useParallax } from '../Composables/useParallax';
const { objetivo, y: mediaY } = useParallax(20);
</script>

<template>
    <section ref="objetivo" class="Engine" id="engine" v-reveal>
        <div class="Container">
            <div class="Head">
                <span class="Tag">
                    <IconBolt stroke="2" />
                    Motor y rendimiento
                </span>
                <h2>Rápido por dentro, simple por fuera.</h2>
                <p>App nativa con Wails + Go: descarga en serio, lanza con el Java correcto y te muestra qué pasó cuando algo falla.</p>
            </div>

            <div class="Cards">
                <div class="Card">
                    <span class="CardIcon"><IconDownload stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Descargas de verdad</b>
                        <small>De 1 a 8 hilos, pausa real, reanudación por rangos, límite de velocidad, reintentos y verificación SHA1.</small>
                    </div>
                    <span class="CardTag">1–8 hilos</span>
                </div>
                <div class="Card">
                    <span class="CardIcon"><IconRocket stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Lanzamiento preciso</b>
                        <small>Detección de Java (auto, sistema, oficial o custom), classpath, natives y argumentos JVM/juego.</small>
                    </div>
                    <span class="CardTag">Java auto</span>
                </div>
                <div class="Card">
                    <span class="CardIcon"><IconAlertTriangle stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Crash con causa real</b>
                        <small>Informe de caída con el motivo concreto, no un cartel genérico, y acceso directo a los registros.</small>
                    </div>
                    <span class="CardTag">Diagnóstico</span>
                </div>
                <div class="Card">
                    <span class="CardIcon"><IconFileText stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Logs en vivo</b>
                        <small>Consola del launcher y del juego en tiempo real, con historial para revisar lo que pasó.</small>
                    </div>
                    <span class="CardTag">Tiempo real</span>
                </div>
            </div>

            <motion.div class="Media" :style="{ y: mediaY }">
                <CapturaCarrusel dominio="Download" :inicial="1" alt="Descarga de una versión de Minecraft en StepLauncher" />
            </motion.div>

            <RouterLink class="Link" to="/docs/descargas">
                Cómo funcionan las descargas
                <IconArrowRight stroke="2" />
            </RouterLink>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.Engine{
    @include seccion;
    background: #000;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2.2rem;
    }
    .Head{
        @include cabecera;
        align-items: center;
        text-align: center;
    }
    .Cards{
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: .8rem;
        width: 100%;
        max-width: 70rem;
    }
    .Card{
        @include tarjeta;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .6rem;
        padding: 1rem;
        transition: background 160ms, border-color 160ms, transform 160ms;
        &:hover{
            background: #ffffff09;
            border-color: #ffffff22;
            transform: translateY(-2px);
        }
        .CardIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.2rem;
            height: 2.2rem;
            border-radius: .55rem;
            border: 1px solid #ffffff15;
            background: #ffffff09;
            svg{
                width: 1.1rem;
                height: 1.1rem;
                opacity: .85;
            }
        }
        .CardTxt{
            display: flex;
            flex-direction: column;
            gap: .25rem;
            b{
                font-family: 'Lexend';
                font-size: .86rem;
                font-weight: 600;
            }
            small{
                font-size: .74rem;
                line-height: 1.55;
                color: #ffffff7a;
            }
        }
        .CardTag{
            margin-top: auto;
            padding-top: .35rem;
            font-size: .62rem;
            color: #ffffff5e;
            text-transform: uppercase;
            letter-spacing: .08em;
        }
    }
    .Media{
        position: relative;
        width: 100%;
        max-width: 70rem;
    }
    .Link{
        display: inline-flex;
        align-items: center;
        gap: .4rem;
        padding: .5rem .2rem;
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
}
@include movil(1000px){
    .Engine{
        .Cards{
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }
}
@include movil(600px){
    .Engine{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.8rem;
        }
        .Cards{
            grid-template-columns: 1fr;
            gap: .65rem;
        }
        .Card{
            padding: .85rem;
            .CardTxt small{
                font-size: .72rem;
            }
        }
    }
}
</style>
