// Vista 3D del jugador (skin + capa) con la librería skinview3d ya presente
// en el proyecto (clase SkinViewer de la versión instalada). Best-effort:
// si una textura no carga, queda el modelo base. Los controles (rotación,
// animación, elytra y modelo de brazos) llegan por props y se aplican en vivo.
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
    SkinViewer,
    IdleAnimation,
    WalkingAnimation,
    RunningAnimation,
    CrouchAnimation,
    HitAnimation,
    FlyingAnimation,
    WaveAnimation,
    SwimAnimation,
    type PlayerAnimation,
} from 'skinview3d';

export type AnimacionVista = 'idle' | 'walk' | 'run' | 'crouch' | 'hit' | 'flying' | 'wave' | 'swim' | 'none';
export type ModeloSkin = 'classic' | 'slim';

const props = withDefaults(
    defineProps<{
        skinUrl: string | null;
        capeUrl: string | null;
        modelo?: ModeloSkin;
        autoRotate?: boolean;
        animation?: AnimacionVista;
        elytra?: boolean;
        alto?: number;
    }>(),
    { modelo: 'classic', autoRotate: false, animation: 'idle', elytra: false, alto: 340 },
);

const lienzo = ref<HTMLCanvasElement | null>(null);
const caja = ref<HTMLElement | null>(null);
let viewer: SkinViewer | null = null;

function crearAnimacion(clave: AnimacionVista): PlayerAnimation | null {
    switch (clave) {
        case 'walk':
            return new WalkingAnimation();
        case 'run':
            return new RunningAnimation();
        case 'crouch':
            return new CrouchAnimation();
        case 'hit':
            return new HitAnimation();
        case 'flying':
            return new FlyingAnimation();
        case 'wave':
            return new WaveAnimation();
        case 'swim':
            return new SwimAnimation();
        case 'none':
            return null;
        default:
            return new IdleAnimation();
    }
}

function aplicarOpciones() {
    if (!viewer) return;
    viewer.autoRotate = props.autoRotate;
    viewer.animation = crearAnimacion(props.animation);
    viewer.playerObject.backEquipment = props.elytra ? 'elytra' : 'cape';
}

function ajustar() {
    if (viewer && caja.value) viewer.setSize(caja.value.clientWidth, caja.value.clientHeight || props.alto);
}

async function cargar() {
    if (!viewer) return;
    if (props.skinUrl) {
        try {
            await viewer.loadSkin(props.skinUrl, { model: props.modelo === 'slim' ? 'slim' : 'default' });
        } catch {
            // Vista previa: si la textura no carga, se deja el modelo base.
        }
    }
    if (props.capeUrl) {
        try {
            await viewer.loadCape(props.capeUrl, { backEquipment: props.elytra ? 'elytra' : 'cape' });
        } catch {
            // Idem.
        }
    }
    aplicarOpciones();
}

onMounted(() => {
    if (!lienzo.value || !caja.value) return;
    try {
        viewer = new SkinViewer({
            canvas: lienzo.value,
            width: caja.value.clientWidth,
            height: props.alto,
            // Zoom chico a propósito: con 1.0 el modelo toca los bordes y
            // recorta cabeza/pies (más la capa). 0.82 deja aire arriba/abajo.
            zoom: 0.82,
            animation: crearAnimacion(props.animation) ?? undefined,
            model: props.modelo === 'slim' ? 'slim' : 'default',
        });
        viewer.autoRotate = props.autoRotate;
        void cargar();
        window.addEventListener('resize', ajustar);
    } catch {
        viewer = null;
    }
});

watch(
    () => [props.skinUrl, props.capeUrl, props.modelo],
    () => {
        void cargar();
    },
);

watch(
    () => [props.autoRotate, props.animation, props.elytra],
    () => aplicarOpciones(),
);

onBeforeUnmount(() => {
    window.removeEventListener('resize', ajustar);
    viewer?.dispose();
    viewer = null;
});
</script>

<template>
    <div class="Stage" ref="caja" :style="{ '--alto': `${alto}px` }">
        <canvas ref="lienzo"></canvas>
    </div>
</template>

<style scoped lang="scss">
.Stage{
    width: 100%;
    height: var(--alto, 340px);
    display: flex;
    justify-content: center;
    canvas{
        display: block;
    }
}
</style>
