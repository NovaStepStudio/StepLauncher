<script setup lang="ts">
import type { Component } from 'vue';
import {
    IconArrowUpRight,
    IconBrandDiscord,
    IconBulb,
    IconMessages,
    IconNews,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';
import decoAmigos from '../../../assets/decorations/Friends.png';

// Servidor oficial de Discord de la comunidad.
const DISCORD_URL = 'https://discord.gg/37dYy9apwE';

interface PuntoComunidad {
    icono: Component;
    titulo: string;
    texto: string;
}

const puntos: PuntoComunidad[] = [
    {
        icono: IconNews,
        titulo: 'Novedades',
        texto: 'Avisos de releases y cambios apenas se publican.',
    },
    {
        icono: IconMessages,
        titulo: 'Ayuda en español',
        texto: 'Preguntá por problemas de instalación, Java o mods y recibí una mano de la comunidad.',
    },
    {
        icono: IconBulb,
        titulo: 'Ideas para el launcher',
        texto: 'Sugerencias y pedidos que el equipo puede seguir de cerca.',
    },
];
</script>

<template>
    <section class="Comunidad" id="comunidad">
        <div class="Container">
            <motion.div
                class="Copy"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconBrandDiscord stroke="2" />
                    Comunidad
                </span>
                <h2>La comunidad está en Discord.</h2>
                <p>
                    El servidor oficial reúne a jugadores de Minecraft Java y al equipo de NovaStepStudio.
                    Entrá gratis, saludá y participá sin vueltas.
                </p>
                <div class="Buttons">
                    <a class="BtnPrimary" :href="DISCORD_URL" target="_blank" rel="noopener">
                        <IconBrandDiscord stroke="2" />
                        Entrar al servidor
                        <IconArrowUpRight stroke="2" />
                    </a>
                    <RouterLink class="Btn" to="/faq">
                        Preguntas frecuentes
                    </RouterLink>
                </div>
                <small class="Meta">Servidor oficial · gratis · en español</small>
            </motion.div>

            <motion.aside
                class="Panel"
                aria-label="Qué hay en el servidor de Discord"
                :initial="{ opacity: 0, y: 28 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.65, delay: 0.08, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <div class="PanelHead">
                    <div class="PanelTitle">
                        <span class="PanelIcon"><IconBrandDiscord stroke="2" /></span>
                        <div>
                            <b>En el servidor</b>
                            <small>StepLauncher · comunidad oficial</small>
                        </div>
                    </div>
                    <img class="Amigos" :src="decoAmigos" alt="" aria-hidden="true" loading="lazy" decoding="async">
                </div>

                <div class="Lista">
                    <article v-for="(punto, i) in puntos" :key="punto.titulo" class="Punto">
                        <span class="PuntoIcon"><component :is="punto.icono" stroke="2" /></span>
                        <div class="PuntoTxt">
                            <b>{{ punto.titulo }}</b>
                            <small>{{ punto.texto }}</small>
                        </div>
                        <span class="Numero">{{ String(i + 1).padStart(2, '0') }}</span>
                    </article>
                </div>

                <a class="PanelLink" :href="DISCORD_URL" target="_blank" rel="noopener">
                    discord.gg/37dYy9apwE
                    <IconArrowUpRight stroke="2" />
                </a>
            </motion.aside>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.Comunidad{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: grid;
        grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Copy{
        @include cabecera;
        .Tag{
            @include etiqueta;
        }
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
                padding: .68rem 1.3rem;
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
        .Meta{
            font-size: .7rem;
            color: #ffffff4d;
        }
    }
    .Panel{
        @include tarjeta;
        position: relative;
        padding: 1.15rem;
        background: #070708;
        overflow: hidden;
    }
    .PanelHead{
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding-bottom: 1rem;
        border-bottom: 1px solid #ffffff10;
        .PanelTitle{
            display: flex;
            align-items: center;
            gap: .65rem;
            min-width: 0;
            .PanelIcon{
                display: flex;
                justify-content: center;
                align-items: center;
                width: 2.35rem;
                height: 2.35rem;
                border-radius: .65rem;
                border: 1px solid #ffffff16;
                background: #ffffff08;
                flex-shrink: 0;
                svg{
                    width: 1.15rem;
                    height: 1.15rem;
                    opacity: .9;
                }
            }
            b{
                display: block;
                font-family: 'Lexend';
                font-size: .92rem;
                font-weight: 600;
            }
            small{
                display: block;
                margin-top: .12rem;
                font-size: .68rem;
                color: #ffffff5e;
            }
        }
        .Amigos{
            width: 6.5rem;
            max-width: 32vw;
            height: auto;
            flex-shrink: 0;
            mix-blend-mode: screen;
            opacity: .95;
            pointer-events: none;
            user-select: none;
        }
    }
    .Lista{
        display: flex;
        flex-direction: column;
        margin-top: .45rem;
    }
    .Punto{
        display: flex;
        align-items: flex-start;
        gap: .75rem;
        padding: .9rem .35rem;
        & + .Punto{
            border-top: 1px solid #ffffff0d;
        }
        .PuntoIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2rem;
            height: 2rem;
            border-radius: .55rem;
            border: 1px solid #ffffff14;
            background: #ffffff07;
            flex-shrink: 0;
            svg{
                width: 1rem;
                height: 1rem;
                opacity: .85;
            }
        }
        .PuntoTxt{
            display: flex;
            flex-direction: column;
            gap: .15rem;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .84rem;
                font-weight: 600;
            }
            small{
                font-size: .74rem;
                line-height: 1.55;
                color: #ffffff76;
            }
        }
        .Numero{
            margin-left: auto;
            padding-top: .15rem;
            font-family: 'Lexend';
            font-size: .68rem;
            color: #ffffff33;
            flex-shrink: 0;
        }
    }
    .PanelLink{
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-top: .8rem;
        padding: .75rem .85rem;
        border: 1px solid #ffffff12;
        border-radius: .65rem;
        background: #ffffff05;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: .78rem;
        color: #ffffffa8;
        text-decoration: none;
        transition: background 150ms, color 150ms, border-color 150ms;
        svg{
            width: 1rem;
            height: 1rem;
            flex-shrink: 0;
        }
        &:hover{
            background: #ffffff0b;
            border-color: #ffffff22;
            color: #fff;
        }
    }
}
@include movil(1000px){
    .Comunidad{
        .Container{
            grid-template-columns: 1fr;
        }
        .Panel{
            width: 100%;
            max-width: 38rem;
        }
    }
}
@include movil(600px){
    .Comunidad{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 2rem;
        }
        .Copy{
            .Buttons{
                flex-direction: column;
                align-items: stretch;
                width: 100%;
                a{
                    width: 100%;
                }
            }
        }
        .Panel{
            padding: .9rem;
        }
        .PanelHead .Amigos{
            width: 4.6rem;
        }
        .Punto{
            padding: .8rem .15rem;
        }
        .PanelLink{
            font-size: .72rem;
        }
    }
}
</style>
