<script setup lang="ts">
import { ref } from 'vue';
import { motion } from 'motion-v';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-vue';
import { capturaEn } from '@/Common/Composables/capturas';

interface Parada {
    titulo: string;
    texto: string;
    imagen: string;
}

const paradas: Parada[] = [
    {
        titulo: 'Menú principal',
        texto: 'Lo esencial a la vista: instancias, mods y novedades, sin menús escondidos.',
        imagen: capturaEn('MainMenu', 0),
    },
    {
        titulo: 'Instancias',
        texto: 'Versión, configuración, verificación y respaldo para cada forma de jugar.',
        imagen: capturaEn('Instances', 1),
    },
    {
        titulo: 'Mods',
        texto: 'Modrinth adentro: mods, shaders, texturas y modpacks, listos para instalar.',
        imagen: capturaEn('Mods', 0),
    },
    {
        titulo: 'Novedades',
        texto: 'El changelog de cada versión, leído dentro del launcher, sin salir a buscarlo.',
        imagen: capturaEn('News', 0),
    },
    {
        titulo: 'En juego',
        texto: 'Java, argumentos, consola en vivo e informe de caída sin salir de la app.',
        imagen: capturaEn('Playing', 0),
    },
];

const activo = ref(0);
const actual = ref<Parada>(paradas[0]!);

function elegir(indice: number): void {
    activo.value = indice;
    actual.value = paradas[indice] ?? paradas[0]!;
}

function anterior(): void {
    elegir((activo.value - 1 + paradas.length) % paradas.length);
}

function siguiente(): void {
    elegir((activo.value + 1) % paradas.length);
}
</script>

<template>
    <section class="Tour" id="tour">
        <div class="Container">
            <div class="Head">
                <h2>Conocé el launcher por dentro.</h2>
                <p>Una recorrida por las pantallas que vas a usar todos los días. Elegí una parada para verla en grande.</p>
            </div>

            <div class="Layout">
                <div class="Tabs" role="tablist" aria-label="Recorrido por StepLauncher">
                    <button
                        v-for="(parada, i) in paradas"
                        :key="parada.titulo"
                        class="Tab"
                        :class="{ on: activo === i }"
                        type="button"
                        role="tab"
                        :aria-selected="activo === i"
                        @click="elegir(i)"
                    >
                        <b>{{ parada.titulo }}</b>
                        <small>{{ parada.texto }}</small>
                    </button>
                </div>

                <motion.div
                    class="Shot"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <Transition name="sl-tour" mode="out-in">
                        <img
                            :key="actual.titulo"
                            :src="actual.imagen"
                            :alt="`Pantalla de ${actual.titulo} en StepLauncher`"
                            loading="lazy"
                            decoding="async"
                        >
                    </Transition>

                    <button class="Flecha antes" type="button" aria-label="Parada anterior" @click="anterior">
                        <IconChevronLeft stroke="2" />
                    </button>
                    <button class="Flecha despues" type="button" aria-label="Parada siguiente" @click="siguiente">
                        <IconChevronRight stroke="2" />
                    </button>
                    <div class="Puntos" role="group" aria-label="Cambiar parada">
                        <button
                            v-for="(parada, i) in paradas"
                            :key="parada.titulo"
                            class="Punto"
                            :class="{ on: activo === i }"
                            type="button"
                            :aria-label="`Ver ${parada.titulo}`"
                            :aria-current="activo === i ? 'true' : undefined"
                            @click="elegir(i)"
                        ></button>
                    </div>
                </motion.div>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.Tour{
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
    .Layout{
        display: grid;
        grid-template-columns: minmax(0, .72fr) minmax(0, 1.28fr);
        align-items: center;
        gap: clamp(1.5rem, 4vw, 3.5rem);
    }
    .Tabs{
        display: flex;
        flex-direction: column;
        gap: .15rem;
    }
    .Tab{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .2rem;
        width: 100%;
        padding: .85rem .9rem;
        border: 1px solid transparent;
        border-left: 2px solid #ffffff14;
        background: transparent;
        color: inherit;
        font-family: inherit;
        text-align: left;
        cursor: pointer;
        transition: background 160ms, border-color 160ms;
        &:hover{
            background: #ffffff06;
        }
        &:focus-visible{
            outline: 2px solid #ffffff80;
            outline-offset: 2px;
        }
        &.on{
            border-left-color: #fff;
            background: #ffffff07;
            small{
                color: #ffffffa8;
            }
        }
        b{
            font-family: 'Lexend';
            font-size: .88rem;
            font-weight: 600;
        }
        small{
            font-size: .74rem;
            line-height: 1.55;
            color: #ffffff5c;
            transition: color 160ms;
        }
    }
    .Shot{
        position: relative;
        border-radius: .25rem;
        border: 1px solid #ffffff1c;
        background: #000;
        box-shadow: 0 30px 70px -34px #000;
        overflow: hidden;
        img{
            display: block;
            width: 100%;
            height: auto;
        }
        .Flecha{
            position: absolute;
            top: 50%;
            transform: translateY(-50%);
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.5rem;
            height: 2.5rem;
            padding: 0;
            border-radius: 99rem;
            border: 1px solid #ffffff26;
            background: #000000b3;
            color: #fff;
            cursor: pointer;
            transition: background 160ms, border-color 160ms;
            svg{
                width: 1.15rem;
                height: 1.15rem;
            }
            &:hover{
                background: #000;
                border-color: #ffffff4d;
            }
            &:focus-visible{
                outline: 2px solid #ffffff80;
                outline-offset: 2px;
            }
            &.antes{
                left: .6rem;
            }
            &.despues{
                right: .6rem;
            }
        }
        .Puntos{
            position: absolute;
            left: 50%;
            bottom: .6rem;
            transform: translateX(-50%);
            display: flex;
            align-items: center;
            gap: .4rem;
            padding: .4rem .5rem;
            border-radius: 99rem;
            border: 1px solid #ffffff1a;
            background: #00000099;
        }
        .Punto{
            width: .55rem;
            height: .55rem;
            padding: 0;
            border: 0;
            border-radius: 99rem;
            background: #ffffff59;
            cursor: pointer;
            transition: background 150ms, transform 150ms;
            &:hover{
                background: #ffffffb3;
            }
            &:focus-visible{
                outline: 2px solid #ffffff80;
                outline-offset: 2px;
            }
            &.on{
                background: #fff;
                transform: scale(1.2);
            }
        }
    }
    .sl-tour-enter-active,
    .sl-tour-leave-active{
        transition: opacity .22s ease;
    }
    .sl-tour-enter-from,
    .sl-tour-leave-to{
        opacity: 0;
    }
}
@include movil(1000px){
    .Tour{
        .Layout{
            grid-template-columns: 1fr;
            gap: 1.6rem;
        }
        .Tabs{
            flex-direction: row;
            overflow-x: auto;
            padding-bottom: .35rem;
            scrollbar-width: none;
            &::-webkit-scrollbar{
                display: none;
            }
        }
        .Tab{
            flex: 0 0 auto;
            width: auto;
            min-width: 11rem;
            border-left: 1px solid #ffffff12;
            border-bottom: 2px solid #ffffff14;
            &.on{
                border-left-color: #ffffff12;
                border-bottom-color: #fff;
            }
            small{
                display: none;
            }
        }
    }
}
@include movil(600px){
    .Tour{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.8rem;
        }
        .Shot{
            border-radius: .6rem;
        }
    }
}
</style>
