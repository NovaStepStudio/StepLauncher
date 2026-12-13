<script setup lang="ts">
import type { Component } from 'vue';
import {
    IconBolt,
    IconBox,
    IconBrandAndroid,
    IconDeviceDesktop,
    IconDownload,
    IconFileText,
    IconKeyboard,
    IconMusic,
    IconNews,
    IconPackage,
    IconPalette,
    IconRocket,
    IconStack2,
    IconUserCircle,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';

interface Caracteristica {
    titulo: string;
    texto: string;
    icono: Component;
    ancho?: boolean;
    completa?: boolean;
}

const caracteristicas: Caracteristica[] = [
    {
        titulo: 'Descargas de verdad',
        texto: 'Cola de versiones, de 1 a 8 hilos, pausa real, reanudación por rangos, límite de velocidad y verificación SHA1.',
        icono: IconDownload,
        ancho: true,
    },
    {
        titulo: 'Lanzamiento',
        texto: 'Detecta Java, arma el classpath y los argumentos por vos. Consola en vivo desde el primer segundo.',
        icono: IconRocket,
    },
    {
        titulo: 'Instancias',
        texto: 'Un perfil por forma de jugar: versión, configuración y carpeta propias. Cloná, verificá y respaldá.',
        icono: IconBox,
    },
    {
        titulo: 'Modloaders',
        texto: 'Fabric, Quilt, LegacyFabric, Forge y NeoForge con resolución Maven y detección del instalado.',
        icono: IconStack2,
    },
    {
        titulo: 'Mods y Modrinth',
        texto: 'Buscá e instalá mods, modpacks, shaders y texturas. Activá, borrá y abrí la carpeta de cada contenido.',
        icono: IconPackage,
        ancho: true,
    },
    {
        titulo: 'Cuentas',
        texto: 'Offline, premium o Yggdrasil propio. Avatares, texturas y Discord Rich Presence en la misma app.',
        icono: IconUserCircle,
    },
    {
        titulo: 'Personalización total',
        texto: 'Fondos imagen, vídeo o dinámicos; fuentes con slots, colores, zoom 50–200%, blur, sombras y movimiento.',
        icono: IconPalette,
        ancho: true,
    },
    {
        titulo: 'Música de fondo',
        texto: 'Poné una pista ambiental en bucle, con entrada progresiva y volumen propio, mientras navegás el menú.',
        icono: IconMusic,
    },
    {
        titulo: 'Noticias y primer arranque',
        texto: 'Changelog por versión dentro del launcher y una bienvenida de siete pasos que deja todo listo.',
        icono: IconNews,
    },
    {
        titulo: 'Atajos básicos',
        texto: 'Un puñado de accesos de teclado para moverte rápido por el launcher.',
        icono: IconKeyboard,
    },
    {
        titulo: 'Logs, crash y capturas',
        texto: 'Consola del launcher y del juego, informe de caída con la causa real y galería de capturas con visor.',
        icono: IconFileText,
    },
    {
        titulo: 'Actualizaciones a tu ritmo',
        texto: 'La versión que instalás queda en tu PC. Si querés una más nueva, la descargás desde la web o GitHub cuando lo decidas.',
        icono: IconDownload,
    },
    {
        titulo: 'Android 15+',
        texto: 'La misma interfaz y personalización en el celular, con StepRuntime propio.',
        icono: IconBrandAndroid,
        completa: true,
    },
];
</script>

<template>
    <section class="FeatureGrid" id="features">
        <div class="Container">
            <div class="Head">
                <span class="Tag">
                    <IconDeviceDesktop stroke="2" />
                    Todo en uno
                </span>
                <h2>Todo lo que necesitás, dentro del launcher.</h2>
                <p>Desde la descarga hasta el último mod: StepLauncher junta el juego, las cuentas, la música y la personalización en una sola app nativa.</p>
            </div>

            <div class="Grid">
                <motion.article
                    v-for="(item, i) in caracteristicas"
                    :key="item.titulo"
                    class="Card"
                    :class="{ Ancha: item.ancho, Completa: item.completa }"
                    :initial="{ opacity: 0, y: 20 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.45, delay: (i % 4) * 0.04, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><component :is="item.icono" stroke="2" /></span>
                    <h3>{{ item.titulo }}</h3>
                    <p>{{ item.texto }}</p>
                </motion.article>
            </div>

            <p class="Foot">
                <span><IconBolt stroke="2" /> Nativo, sin Electron</span>
                <span><IconFileText stroke="2" /> Crash con causa real</span>
                <span><IconBrandAndroid stroke="2" /> Android en desarrollo</span>
            </p>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.FeatureGrid{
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
        gap: .5rem;
        padding: 1.05rem 1.1rem 1.15rem 1.1rem;
        min-width: 0;
        transition: background 180ms, border-color 180ms;
        &:hover{
            background: #ffffff08;
            border-color: #ffffff20;
        }
        &.Ancha{
            grid-column: span 2;
        }
        .CardIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.1rem;
            height: 2.1rem;
            margin-bottom: .1rem;
            border-radius: .55rem;
            border: 1px solid #ffffff14;
            background: #ffffff07;
            flex-shrink: 0;
            svg{
                width: 1.05rem;
                height: 1.05rem;
                opacity: .85;
            }
        }
        h3{
            margin: 0;
            font-family: 'Lexend';
            font-size: .94rem;
            font-weight: 600;
            letter-spacing: -.01em;
        }
        p{
            @include texto;
            font-size: .8rem;
            line-height: 1.6;
            color: #ffffff82;
        }
    }
    .Foot{
        display: flex;
        flex-wrap: wrap;
        gap: .5rem 1.6rem;
        margin: 0;
        font-size: .72rem;
        color: #ffffff52;
        span{
            display: flex;
            align-items: center;
            gap: .35rem;
            svg{
                width: .92rem;
                height: .92rem;
                opacity: .65;
            }
        }
    }
}
@include movil(1000px){
    .FeatureGrid{
        .Grid{
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        // En dos columnas las tarjetas anchas dejarían huecos: todas
        // ocupan una celda y la última cierra la fila completa.
        .Card.Ancha{
            grid-column: span 1;
        }
        .Card.Completa{
            grid-column: span 2;
        }
    }
}
@include movil(600px){
    .FeatureGrid{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.8rem;
        }
        .Grid{
            grid-template-columns: 1fr;
            gap: .65rem;
        }
        .Card.Ancha,
        .Card.Completa{
            grid-column: span 1;
        }
        .Card{
            padding: .95rem 1rem;
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            column-gap: .7rem;
            .CardIcon{
                margin-bottom: 0;
            }
            h3{
                font-size: .9rem;
            }
            p{
                flex-basis: 100%;
                padding-left: 2.8rem;
                font-size: .76rem;
            }
        }
        .Foot{
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: .6rem;
        }
    }
}
</style>
