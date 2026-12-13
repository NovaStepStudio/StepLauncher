<script setup lang="ts">
import {
    IconArrowRight,
    IconBlocks,
    IconBrush,
    IconFolder,
    IconPackage,
    IconPuzzle,
    IconSearch,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { capturaEn } from '@/Common/Composables/capturas';
import { useParallax } from '../Composables/useParallax';
import decoJinete from '../../../assets/decorations/SteveAndHorse.png';

import fabric from '../../../assets/modloaders/fabric.webp';
import forge from '../../../assets/modloaders/forge.webp';
import neoforge from '../../../assets/modloaders/neoforge.webp';
import quilt from '../../../assets/modloaders/quilt.webp';
import legacyfabric from '../../../assets/modloaders/legacyfabric.webp';

const captura = capturaEn('Mods', 0);
const { objetivo, y: imagenY } = useParallax(20);

const loaders = [
    { nombre: 'Fabric', img: fabric },
    { nombre: 'Forge', img: forge },
    { nombre: 'NeoForge', img: neoforge },
    { nombre: 'Quilt', img: quilt },
    { nombre: 'LegacyFabric', img: legacyfabric },
];
</script>

<template>
    <section ref="objetivo" class="Mods" id="mods" v-reveal>
        <div class="Container">
            <div class="Head">
                <span class="Tag">
                    <IconPuzzle stroke="2" />
                    Mods y contenido
                </span>
                <h2>Modeá sin salir del launcher.</h2>
                <p>Buscá e instalá mods, modpacks, shaders y texturas desde Modrinth, directo a la instancia que estés usando.</p>
            </div>

            <div class="Split">
                <motion.div class="Media" :style="{ y: imagenY }">
                    <img class="Deco" :src="decoJinete" alt="" aria-hidden="true" loading="lazy" decoding="async">
                    <div class="Shot">
                        <img :src="captura" alt="Buscador de mods de StepLauncher" loading="lazy" decoding="async">
                    </div>
                </motion.div>

                <div class="Points">
                    <div class="Point">
                        <span class="PointIcon"><IconSearch stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Buscador real</b>
                            <small>Consulta la API pública de Modrinth con búsqueda, filtros por categoría y loader, orden y hasta 100 resultados por página.</small>
                        </div>
                    </div>
                    <div class="Point">
                        <span class="PointIcon"><IconPackage stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Todo el contenido</b>
                            <small>Mods, modpacks, shaders y paquetes de recursos. Cada tarjeta muestra autor, descargas, seguidores y compatibilidad.</small>
                        </div>
                    </div>
                    <div class="Point">
                        <span class="PointIcon"><IconFolder stroke="2" /></span>
                        <div class="PointTxt">
                            <b>Instalado bajo control</b>
                            <small>Encendé, apagá, borrá y abrí la carpeta de cada contenido desde un solo panel, sin buscar carpeta por carpeta.</small>
                        </div>
                    </div>
                    <div class="Point">
                        <span class="PointIcon"><IconBlocks stroke="2" /></span>
                        <div class="PointTxt">
                            <b>El loader correcto</b>
                            <small>Fabric, Quilt, LegacyFabric, Forge y NeoForge con resolución Maven y detección del instalado.</small>
                        </div>
                    </div>

                    <div class="Loaders" aria-label="Modloaders compatibles">
                        <span v-for="loader in loaders" :key="loader.nombre" class="Loader" :title="loader.nombre">
                            <img :src="loader.img" :alt="loader.nombre" loading="lazy" decoding="async">
                        </span>
                        <RouterLink class="Link" to="/docs/modloaders-mods">
                            Ver documentación
                            <IconArrowRight stroke="2" />
                        </RouterLink>
                    </div>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.Mods{
    @include seccion;
    background: linear-gradient(180deg, #000, #050506 40%, #000);
    border-top: 1px solid #ffffff08;
    border-bottom: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 2.4rem;
    }
    .Head{
        @include cabecera;
        align-self: flex-end;
        align-items: flex-start;
        text-align: left;
    }
    .Split{
        display: grid;
        grid-template-columns: minmax(0, 1.1fr) minmax(0, .9fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Media{
        position: relative;
        min-width: 0;
    }
    .Deco{
        position: absolute;
        left: -1.5rem;
        bottom: -2.5rem;
        height: 15rem;
        width: auto;
        pointer-events: none;
        user-select: none;
        filter: drop-shadow(0 0 1rem #000);
        z-index: 3;
    }
    .Shot{
        position: relative;
        border-radius: .25rem;
        border: 1px solid #ffffff1c;
        background: #0b0b0d;
        box-shadow: 0 40px 80px -34px #000;
        overflow: hidden;
        img{
            display: block;
            width: 100%;
            height: auto;
        }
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
    .Loaders{
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: .45rem;
        margin-top: .2rem;
        .Loader{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.1rem;
            height: 2.1rem;
            border-radius: .5rem;
            border: 1px solid #ffffff10;
            background: #ffffff06;
            transition: background 150ms, border-color 150ms, transform 150ms;
            img{
                width: 1.3rem;
                height: 1.3rem;
                object-fit: contain;
                opacity: .75;
            }
            &:hover{
                background: #ffffff10;
                border-color: #ffffff24;
                transform: translateY(-2px);
            }
        }
        .Link{
            display: inline-flex;
            align-items: center;
            gap: .35rem;
            margin-left: .4rem;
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
}
@include movil(1000px){
    .Mods{
        .Head{
            align-self: stretch;
        }
        .Split{
            grid-template-columns: 1fr;
        }
        .Media{
            order: 1;
        }
        .Points{
            order: 2;
        }
        .Deco{
            height: 10rem;
            left: -1rem;
            bottom: -1.5rem;
            opacity: .55;
        }
    }
}
@include movil(600px){
    .Mods{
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
        .Shot{
            border-radius: .75rem;
        }
        .Loaders{
            gap: .4rem;
            .Link{
                width: 100%;
                margin-left: 0;
                padding: .4rem 0;
            }
        }
    }
}
</style>
