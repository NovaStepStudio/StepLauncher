<script setup lang="ts">
import type { Component } from 'vue';
import { IconBox, IconDownload, IconKey, IconLabel, IconMusic, IconPalette, IconPuzzle } from '@tabler/icons-vue';
import { motion } from 'motion-v';

interface Pieza {
    icono: Component;
    titulo: string;
    texto: string;
    ancha?: boolean;
}

const piezas: Pieza[] = [
    {
        icono: IconDownload,
        titulo: 'Descarga y ejecución oficial',
        texto: 'Minecraft Java y los modloaders se descargan desde fuentes oficiales y se ejecutan en tu PC. Sin intermediarios raros.',
        ancha: true,
    },
    {
        icono: IconBox,
        titulo: 'Instancias y versiones',
        texto: 'Cada perfil con su versión, su Java y su configuración. Cloná, verificá y organizá.',
    },
    {
        icono: IconPuzzle,
        titulo: 'Mods integrados',
        texto: 'Modrinth dentro del launcher: mods, modpacks, shaders y texturas con todos los loaders.',
    },
    {
        icono: IconMusic,
        titulo: 'Música de fondo',
        texto: 'Una pista ambiental en bucle con volumen propio mientras navegás el menú.',
    },
    {
        icono: IconPalette,
        titulo: 'Personalización total',
        texto: 'Fondos, colores, fuentes y efectos con vista previa en vivo.',
    },
    {
        icono: IconKey,
        titulo: 'Cuentas con Yggdrasil público',
        texto: 'Tu identidad en el juego — nombre, UUID, skin y capa — con un servicio de autenticación abierto a cualquier servidor que lo acepte.',
        ancha: true,
    },
];
</script>

<template>
    <section class="Project">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconLabel stroke="2" />
                    El proyecto
                </span>
                <h2>Todo Minecraft en una sola app.</h2>
                <p>Sin launchers pesados ni mil programas: descarga oficial, instancias, mods, cuentas con Yggdrasil y música de fondo conviven en StepLauncher.</p>
            </motion.div>

            <div class="Grid">
                <motion.article
                    v-for="(pieza, i) in piezas"
                    :key="pieza.titulo"
                    class="Card"
                    :class="{ Ancha: pieza.ancha }"
                    :initial="{ opacity: 0, y: 22 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, delay: (i % 3) * 0.06, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><component :is="pieza.icono" stroke="2" /></span>
                    <div class="CardTxt">
                        <b>{{ pieza.titulo }}</b>
                        <small>{{ pieza.texto }}</small>
                    </div>
                </motion.article>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Project{
    @include seccion;
    background: #000;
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
        grid-template-columns: repeat(3, minmax(0, 1fr));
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
        &.Ancha{
            grid-column: span 2;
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
                font-size: .92rem;
                font-weight: 600;
            }
            small{
                font-size: .78rem;
                line-height: 1.6;
                color: #ffffff78;
            }
        }
    }
}
@include movil(1000px){
    .Project{
        .Grid{
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .Card.Ancha{
            grid-column: span 2;
        }
    }
}
@include movil(600px){
    .Project{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
        }
        .Grid{
            grid-template-columns: 1fr;
        }
        .Card.Ancha{
            grid-column: span 1;
        }
        .Card{
            flex-direction: row;
            align-items: flex-start;
            padding: .95rem;
        }
    }
}
</style>
