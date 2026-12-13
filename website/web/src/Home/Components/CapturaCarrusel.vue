<script setup lang="ts">
import { computed, ref } from 'vue';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-vue';
import { capturasDe, type DominioCaptura } from '@/Common/Composables/capturas';

const props = withDefaults(
    defineProps<{
        dominio: DominioCaptura;
        alt: string;
        inicial?: number;
        plano?: boolean;
    }>(),
    { inicial: 0, plano: false },
);

const imagenes = capturasDe(props.dominio);
const indice = ref(Math.min(Math.max(props.inicial, 0), Math.max(imagenes.length - 1, 0)));
const captura = computed(() => imagenes[indice.value] ?? '');

function anterior(): void {
    if (imagenes.length === 0) return;
    indice.value = (indice.value - 1 + imagenes.length) % imagenes.length;
}

function siguiente(): void {
    if (imagenes.length === 0) return;
    indice.value = (indice.value + 1) % imagenes.length;
}

function irA(i: number): void {
    indice.value = i;
}
</script>

<template>
    <div class="Carrusel" :class="{ plano }">
        <Transition name="cap" mode="out-in">
            <img :key="indice" :src="captura" :alt="alt" loading="lazy" decoding="async">
        </Transition>

        <template v-if="imagenes.length > 1">
            <button class="Flecha antes" type="button" aria-label="Imagen anterior" @click="anterior">
                <IconChevronLeft stroke="2" />
            </button>
            <button class="Flecha despues" type="button" aria-label="Imagen siguiente" @click="siguiente">
                <IconChevronRight stroke="2" />
            </button>
            <div class="Puntos" role="group" aria-label="Cambiar imagen">
                <button
                    v-for="(imagen, i) in imagenes"
                    :key="imagen"
                    class="Punto"
                    :class="{ on: indice === i }"
                    type="button"
                    :aria-label="`Ver imagen ${i + 1}`"
                    :aria-current="indice === i ? 'true' : undefined"
                    @click="irA(i)"
                ></button>
            </div>
        </template>
    </div>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.Carrusel{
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
    // Sin marco propio: llena el contenedor que lo recorta (p. ej. la pantalla
    // del celular en Mobile/AndroidDownload) y la imagen cubre el área.
    &.plano{
        height: 100%;
        border: 0;
        border-radius: 0;
        box-shadow: none;
        background: #000;
        img{
            height: 100%;
            object-fit: cover;
        }
        .Flecha{
            width: 2rem;
            height: 2rem;
        }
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
    .cap-enter-active,
    .cap-leave-active{
        transition: opacity .25s ease;
    }
    .cap-enter-from,
    .cap-leave-to{
        opacity: 0;
    }
}
@include movil(600px){
    .Carrusel{
        border-radius: .75rem;
    }
}
</style>
