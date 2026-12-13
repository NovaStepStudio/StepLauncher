<script setup lang="ts">
import type { Component } from 'vue';
import { IconAppWindow, IconBlocks, IconKey, IconServer, IconShieldCheck, IconWorld } from '@tabler/icons-vue';
import { motion } from 'motion-v';

interface Pieza {
    icono: Component;
    ruta: string;
    titulo: string;
    texto: string;
}

const piezas: Pieza[] = [
    {
        icono: IconAppWindow,
        ruta: 'launcher/',
        titulo: 'La app',
        texto: 'El programa de escritorio: backend en Go con Wails v3 y frontend en Vue 3. Descargas, lanzamiento, mods, instancias, cuentas y música.',
    },
    {
        icono: IconWorld,
        ruta: 'website/',
        titulo: 'Esta web',
        texto: 'Landing, descargas, historial y tu panel de cuenta. Vue 3 + Vite, desplegada como sitio estático en Cloudflare Pages.',
    },
    {
        icono: IconServer,
        ruta: 'api/',
        titulo: 'El backend',
        texto: 'La API de cuentas y comunidad: Cloudflare Workers con validación estricta y datos en Supabase, versionada para no romper nada.',
    },
    {
        icono: IconKey,
        ruta: 'yggdrasil/',
        titulo: 'Auth público',
        texto: 'Servicio de autenticación compatible con Yggdrasil: tu identidad —nombre, UUID y texturas— que cualquier servidor puede aceptar.',
    },
];
</script>

<template>
    <section class="Ecosystem">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconBlocks stroke="2" />
                    El ecosistema
                </span>
                <h2>Un monorepo, cuatro piezas.</h2>
                <p>Launcher, web, API y Yggdrasil viven en el mismo repositorio pero se desarrollan y despliegan por separado: lo que cambia en uno no rompe al otro.</p>
            </motion.div>

            <div class="Grid">
                <motion.article
                    v-for="(pieza, i) in piezas"
                    :key="pieza.ruta"
                    class="Card"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, delay: (i % 2) * 0.07, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <div class="CardHead">
                        <span class="CardIcon"><component :is="pieza.icono" stroke="2" /></span>
                        <code>{{ pieza.ruta }}</code>
                        <span class="Numero">{{ String(i + 1).padStart(2, '0') }}</span>
                    </div>
                    <div class="CardTxt">
                        <b>{{ pieza.titulo }}</b>
                        <small>{{ pieza.texto }}</small>
                    </div>
                </motion.article>
            </div>

            <motion.p
                class="Foot"
                :initial="{ opacity: 0, y: 18 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.5, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <IconShieldCheck stroke="2" />
                Cada pieza se verifica y despliega por separado: la app con Wails, la web con Bun y los servicios con su propio typecheck.
            </motion.p>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Ecosystem{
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
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: .85rem;
    }
    .Card{
        @include tarjeta;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
        padding: 1.15rem;
        background: #ffffff04;
        transition: background 160ms, border-color 160ms, transform 160ms;
        &:hover{
            background: #ffffff08;
            border-color: #ffffff20;
            transform: translateY(-2px);
        }
        .CardHead{
            display: flex;
            align-items: center;
            gap: .7rem;
            padding-bottom: .95rem;
            border-bottom: 1px solid #ffffff10;
            .CardIcon{
                display: flex;
                justify-content: center;
                align-items: center;
                width: 2.3rem;
                height: 2.3rem;
                border-radius: .6rem;
                border: 1px solid #ffffff16;
                background: #ffffff08;
                flex-shrink: 0;
                svg{
                    width: 1.12rem;
                    height: 1.12rem;
                    opacity: .88;
                }
            }
            code{
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: .82rem;
                color: #ffffffc4;
            }
            .Numero{
                margin-left: auto;
                font-family: 'Lexend';
                font-size: .68rem;
                color: #ffffff33;
            }
        }
        .CardTxt{
            display: flex;
            flex-direction: column;
            gap: .3rem;
            b{
                font-family: 'Lexend';
                font-size: .98rem;
                font-weight: 600;
            }
            small{
                font-size: .8rem;
                line-height: 1.65;
                color: #ffffff78;
            }
        }
    }
    .Foot{
        display: flex;
        align-items: flex-start;
        gap: .55rem;
        margin: 0;
        font-size: .76rem;
        line-height: 1.6;
        color: #ffffff66;
        svg{
            width: 1rem;
            height: 1rem;
            margin-top: .15rem;
            flex-shrink: 0;
            opacity: .75;
        }
    }
}
@include movil(800px){
    .Ecosystem{
        .Grid{
            grid-template-columns: 1fr;
        }
    }
}
@include movil(600px){
    .Ecosystem{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.6rem;
        }
        .Card{
            padding: 1rem;
        }
    }
}
</style>
