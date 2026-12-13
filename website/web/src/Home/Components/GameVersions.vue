<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { IconArrowRight, IconBrandAndroid, IconDeviceGamepad2, IconDownload } from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { useUltimaVersionMinecraft } from '../Composables/useUltimaVersionMinecraft';
import explora from '../../../assets/game/ExploreComposite.png';
import sobrevive from '../../../assets/game/SurviveComposite.png';
import construye from '../../../assets/game/BuildAlmostAnything.png';
import amigos from '../../../assets/game/FunWithFriends.png';
import cabra from '../../../assets/decorations/goat.png';

const { ultima, totalVersiones, totalSnapshots, load } = useUltimaVersionMinecraft();

const formato = new Intl.NumberFormat('es-AR');
const ultimaTxt = computed(() => ultima.value || 'la más reciente');
const totalTxt = computed(() => (totalVersiones.value > 0 ? formato.format(totalVersiones.value) : ''));

const capturas = [
    { src: sobrevive, alt: 'Sobreviviendo la noche en Minecraft', texto: 'Sobrevive' },
    { src: construye, alt: 'Construyendo en Minecraft', texto: 'Construí' },
    { src: amigos, alt: 'Jugando con amigos en Minecraft', texto: 'Jugá con amigos' },
];

onMounted(() => load());
</script>

<template>
    <section class="GameVersions" id="versiones">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 26 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.65, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconDeviceGamepad2 stroke="2" />
                    Todas las versiones
                </span>
                <h2>Ejecutá todas las versiones de Minecraft, de la 1.0 a la {{ ultimaTxt }}.</h2>
                <p>
                    El selector del launcher lista el historial completo publicado por Mojang
                    <template v-if="totalTxt">({{ totalTxt }} versiones{{ totalSnapshots > 0 ? `, incluidas ${formato.format(totalSnapshots)} snapshots` : '' }})</template>:
                    elegís una, se descarga sola con su Java y jugás.
                </p>
            </motion.div>

            <motion.div
                class="Range"
                aria-label="Rango de versiones compatibles"
                :initial="{ opacity: 0, y: 22 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, delay: 0.05, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <div class="RangeItem">
                    <b>1.0</b>
                    <small>donde empezó todo</small>
                </div>
                <span class="RangeLine" aria-hidden="true"><IconArrowRight stroke="2" /></span>
                <div class="RangeItem actual">
                    <b>{{ ultimaTxt }}</b>
                    <small>última release de Mojang</small>
                </div>
                <div class="RangeItem android">
                    <b><IconBrandAndroid stroke="2" /> 15+</b>
                    <small>y en tu celular, en desarrollo</small>
                </div>
            </motion.div>

            <motion.figure
                class="Featured"
                :initial="{ opacity: 0, y: 34 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.7, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <img :src="explora" alt="Explorando montañas en Minecraft" loading="lazy" decoding="async">
                <span class="ShotTag">Explorá mundos infinitos</span>
                <img class="Goat" :src="cabra" alt="" aria-hidden="true" loading="lazy" decoding="async">
            </motion.figure>

            <div class="Grid">
                <motion.figure
                    v-for="(captura, i) in capturas"
                    :key="captura.texto"
                    class="Shot"
                    :initial="{ opacity: 0, y: 26 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.6, delay: i * 0.08, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <img :src="captura.src" :alt="captura.alt" loading="lazy" decoding="async">
                    <span class="ShotTag">{{ captura.texto }}</span>
                </motion.figure>
            </div>

            <motion.div
                class="Foot"
                :initial="{ opacity: 0, y: 20 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <p>Capturas del juego, no del launcher: esto es lo que vas a estar jugando.</p>
                <RouterLink class="BtnPrimary" to="/download">
                    <IconDownload stroke="2" />
                    Descargar StepLauncher
                    <IconArrowRight stroke="2" />
                </RouterLink>
            </motion.div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.GameVersions{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    scroll-margin-top: 5rem;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 1.6rem;
    }
    .Head{
        @include cabecera;
        align-items: center;
        text-align: center;
        max-width: 52rem;
        margin-inline: auto;
        h2{
            font-size: clamp(2rem, 4.6vw, 3.4rem);
            line-height: 1.05;
        }
        p{
            max-width: 42rem;
        }
    }
    .Range{
        display: flex;
        align-items: center;
        justify-content: center;
        gap: clamp(.8rem, 3vw, 2rem);
        flex-wrap: wrap;
        padding: 1.3rem 1.4rem;
        border: 1px solid #ffffff12;
        border-radius: 1rem;
        background: #ffffff04;
        .RangeItem{
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: .25rem;
            text-align: center;
            b{
                display: inline-flex;
                align-items: center;
                gap: .4rem;
                font-family: 'Lexend';
                font-size: clamp(1.7rem, 4vw, 2.8rem);
                font-weight: 700;
                line-height: 1;
                letter-spacing: -.03em;
                svg{
                    width: 1.6rem;
                    height: 1.6rem;
                    opacity: .8;
                }
            }
            small{
                font-size: .7rem;
                color: #ffffff5e;
            }
            &.actual b{
                color: #fff;
            }
            &.android{
                padding-left: clamp(.8rem, 3vw, 2rem);
                border-left: 1px solid #ffffff14;
                b{
                    font-size: clamp(1.15rem, 2.4vw, 1.6rem);
                    color: #7ee787c4;
                }
                small{
                    max-width: 11rem;
                }
            }
        }
        .RangeLine{
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 3rem;
            flex: 0 1 8rem;
            height: 1px;
            background: #ffffff26;
            position: relative;
            svg{
                width: 1.1rem;
                height: 1.1rem;
                color: #ffffff73;
                background: #000;
                padding-inline: .2rem;
            }
        }
    }
    .Featured,
    .Shot{
        position: relative;
        margin: 0;
        overflow: hidden;
        border-radius: 1rem;
        border: 1px solid #ffffff1c;
        background: #000;
        box-shadow: 0 42px 90px -38px #000;
        img{
            display: block;
            width: 100%;
            height: auto;
        }
        .ShotTag{
            position: absolute;
            left: 1rem;
            bottom: 1rem;
            padding: .45rem .8rem;
            border-radius: 99rem;
            border: 1px solid #ffffff26;
            background: #000000b8;
            font-family: 'Lexend';
            font-size: .78rem;
            font-weight: 600;
            color: #fff;
            pointer-events: none;
        }
    }
    .Featured{
        .Goat{
            position: absolute;
            right: 1.2rem;
            bottom: 0;
            width: auto;
            height: 11rem;
            max-width: 26vw;
            pointer-events: none;
            user-select: none;
            filter: drop-shadow(0 0 1rem #000);
        }
    }
    .Grid{
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: .85rem;
        .Shot img{
            aspect-ratio: 16 / 9;
            object-fit: cover;
            height: 100%;
        }
    }
    .Foot{
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1rem 1.5rem;
        p{
            margin: 0;
            max-width: 30rem;
            font-size: .82rem;
            line-height: 1.6;
            color: #ffffff66;
        }
        .BtnPrimary{
            display: inline-flex;
            justify-content: center;
            align-items: center;
            gap: .45rem;
            padding: .74rem 1.35rem;
            border-radius: 99rem;
            border: 1px solid #fff;
            background: #fff;
            color: #000;
            font-size: .86rem;
            font-weight: 600;
            text-decoration: none;
            transition: background 150ms, transform 150ms;
            svg{
                width: 1.05rem;
                height: 1.05rem;
            }
            &:hover{
                background: #e6e6e6;
                transform: translateY(-1px);
            }
        }
    }
}
@include movil(800px){
    .GameVersions{
        .Grid{
            grid-template-columns: 1fr;
            max-width: 34rem;
            margin-inline: auto;
            width: 100%;
        }
        .Featured .Goat{
            height: 7.5rem;
            right: .6rem;
        }
        .Range .RangeItem.android{
            border-left: 0;
            padding-left: 0;
        }
    }
}
@include movil(600px){
    .GameVersions{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.2rem;
        }
        .Range{
            padding: 1rem;
            gap: .7rem;
        }
        .Featured,
        .Shot{
            border-radius: .75rem;
            .ShotTag{
                left: .7rem;
                bottom: .7rem;
                font-size: .7rem;
            }
        }
        .Featured .Goat{
            display: none;
        }
        .Foot{
            flex-direction: column;
            align-items: stretch;
            text-align: center;
            .BtnPrimary{
                width: 100%;
            }
        }
    }
}
</style>
