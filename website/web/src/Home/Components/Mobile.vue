<script setup lang="ts">
import {
    IconArrowRight,
    IconBrandAndroid,
    IconDeviceMobile,
    IconPalette,
    IconShieldCheck,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';
import CapturaCarrusel from './CapturaCarrusel.vue';

// Capturas reales en Android, en horizontal tal como se ve en el celular:
// se cambian con las flechas/puntos sobre la pantalla.

</script>

<template>
    <section class="Movil" id="android">
        <div class="Container">
            <div class="Copy">
                <span class="Tag">
                    <IconBrandAndroid stroke="2" />
                    También en tu celular
                </span>
                <h2>La misma experiencia, en horizontal.</h2>
                <p>Android 15 o superior lleva la misma interfaz, la misma personalización y la misma lógica de instancias que el escritorio. El launcher arranca en horizontal, como se juega.</p>

                <div class="Points">
                    <div class="Point">
                        <span class="PointIcon"><IconDeviceMobile stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Una sola interfaz</b>
                            <small>La librería Ui y los tokens se comparten: lo que ves en PC es lo que ves en el celular.</small>
                        </div>
                    </div>
                    <div class="Point">
                        <span class="PointIcon"><IconShieldCheck stroke="2" /></span>
                        <div class="PointTxt">
                            <b>StepRuntime</b>
                            <small>Motor de ejecución propio para Android, separado del lanzamiento de escritorio.</small>
                        </div>
                    </div>
                    <div class="Point">
                        <span class="PointIcon"><IconPalette stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Personalización compartida</b>
                            <small>Fondos, fuentes, colores y zoom viajan con tu configuración.</small>
                        </div>
                    </div>
                </div>

                <div class="Foot">
                    <span class="State"><i></i> En desarrollo activo</span>
                    <span>Android 15+ · API 35</span>
                    <RouterLink class="Link" to="/download">
                        Ver descargas
                        <IconArrowRight stroke="2" />
                    </RouterLink>
                </div>
            </div>

            <motion.div
                class="Media"
                :initial="{ opacity: 0, y: 26 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.65, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <div class="Device">
                    <span class="Island" aria-hidden="true"></span>
                    <div class="Screen">
                        <CapturaCarrusel plano dominio="Android" alt="StepLauncher en un celular Android en horizontal" />
                    </div>
                </div>
            </motion.div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.Movil{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: grid;
        grid-template-columns: minmax(0, .92fr) minmax(0, 1.08fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Copy{
        @include cabecera;
    }
    .Points{
        display: flex;
        flex-direction: column;
        gap: .5rem;
        margin-top: .9rem;
    }
    .Point{
        display: flex;
        align-items: flex-start;
        gap: .65rem;
        padding: .7rem .8rem;
        border: 1px solid #ffffff10;
        border-radius: .7rem;
        background: #ffffff04;
        .PointIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 1.9rem;
            height: 1.9rem;
            border-radius: .45rem;
            border: 1px solid #ffffff14;
            background: #ffffff07;
            flex-shrink: 0;
            svg{
                width: .95rem;
                height: .95rem;
                opacity: .82;
            }
        }
        .PointTxt{
            display: flex;
            flex-direction: column;
            gap: .12rem;
            b{
                font-family: 'Lexend';
                font-size: .82rem;
                font-weight: 600;
            }
            small{
                font-size: .72rem;
                line-height: 1.5;
                color: #ffffff76;
            }
        }
    }
    .Foot{
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: .5rem 1.1rem;
        margin-top: .9rem;
        font-size: .7rem;
        color: #ffffff5e;
        .State{
            display: flex;
            align-items: center;
            gap: .35rem;
            color: #7ee787c7;
            i{
                width: .4rem;
                height: .4rem;
                border-radius: 99rem;
                background: #7ee787;
            }
        }
        .Link{
            display: inline-flex;
            align-items: center;
            gap: .35rem;
            font-size: .78rem;
            font-weight: 600;
            color: #ffffffa8;
            text-decoration: none;
            transition: color 150ms, gap 150ms;
            svg{
                width: .95rem;
                height: .95rem;
            }
            &:hover{
                color: #fff;
                gap: .55rem;
            }
        }
    }
    .Media{
        position: relative;
        display: flex;
        justify-content: center;
        min-width: 0;
    }
    // Celular panorámico real (20:9): carcasa fina, pantalla casi al borde
    // y cámara perforada sobre el lateral corto, tal como queda al girarlo.
    .Device{
        position: relative;
        width: 100%;
        max-width: 36rem;
        padding: .25rem;
        border-radius: 1.5rem;
        border: 1px solid #ffffff26;
        background: #0a0a0c;
        box-shadow:
            0 42px 84px -36px #000,
            0 0 0 1px #ffffff07 inset;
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
        border-radius: 1.2rem;
        border: 1px solid #ffffff0d;
        background: #000;
        overflow: hidden;
        aspect-ratio: 20 / 9;
    }
}
@include movil(1000px){
    .Movil{
        .Container{
            grid-template-columns: 1fr;
            gap: 2.5rem;
        }
        .Media{
            order: -1;
        }
    }
}
@include movil(600px){
    .Movil{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 2rem;
        }
        .Point{
            padding: .65rem .7rem;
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
