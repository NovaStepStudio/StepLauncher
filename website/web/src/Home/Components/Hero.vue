<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import {
    IconArrowUpRight,
    IconBrandAndroid,
    IconBrandApple,
    IconBrandGithub,
    IconBrandWindows,
    IconDownload,
    IconShieldCheck,
    IconTerminal,
} from '@tabler/icons-vue';
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'motion-v';
import { useVersion } from '@/Common/Composables/useVersion';
import { capturaEn } from '@/Common/Composables/capturas';

import bg1 from '../../../assets/background/1.webp';
import bg2 from '../../../assets/background/2.webp';
import bg3 from '../../../assets/background/3.webp';
import bg4 from '../../../assets/background/4.webp';
import bg5 from '../../../assets/background/5.webp';
import bg6 from '../../../assets/background/6.webp';
import bg7 from '../../../assets/background/7.webp';
import bg8 from '../../../assets/background/8.webp';
import bg9 from '../../../assets/background/9.webp';
import bg10 from '../../../assets/background/10.webp';

// Imports estáticos del 1 al 10: Vite los incluye en el bundle final.
const fondos: string[] = [bg1, bg2, bg3, bg4, bg5, bg6, bg7, bg8, bg9, bg10];

// Fundido a negro: la capa se apaga del todo, se cambia el fondo y se
// enciende. Nunca hay dos imágenes visibles a la vez, no se mezclan.
const INTERVALO_MS = 60000;
const APAGADO_MS = 650;
const fondo = ref('');
const encendido = ref(false);
const indice = ref(fondos.length - 1);
let intervalo: number | undefined;
let cambio: number | undefined;

function otroIndice(): number {
    if (fondos.length < 2) return indice.value;
    let n = indice.value;
    while (n === indice.value) {
        n = Math.floor(Math.random() * fondos.length);
    }
    return n;
}

function rotar(): void {
    encendido.value = false;
    if (cambio !== undefined) {
        window.clearTimeout(cambio);
    }
    cambio = window.setTimeout(() => {
        indice.value = otroIndice();
        fondo.value = fondos[indice.value] ?? '';
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                encendido.value = true;
            });
        });
    }, APAGADO_MS);
}

const { version, load } = useVersion();

const captura = capturaEn('MainMenu', 0);

// El logo cuenta clics para el easter egg Bad Apple (5 seguidos lo abren).
const emite = defineEmits<{ clicLogo: [] }>();

// --- Movimiento de la presentación ---------------------------------------
// El hero se mueve en dos planos: la entrada escalonada al montar y el
// paralaje vinculado al scroll. La captura además responde al puntero con
// una inclinación sutil (solo mouse, nunca en táctil).
const hero = ref<HTMLElement | null>(null);

const punteroX = useMotionValue(0);
const punteroY = useMotionValue(0);

const inclinacionY = useSpring(useTransform(punteroX, [-0.5, 0.5], [-3.5, 3.5]), {
    stiffness: 90,
    damping: 22,
});
const inclinacionX = useSpring(useTransform(punteroY, [-0.5, 0.5], [3, -3]), {
    stiffness: 90,
    damping: 22,
});

const { scrollYProgress } = useScroll({
    target: hero,
    offset: ['start start', 'end start'],
});
const copiaY = useTransform(scrollYProgress, [0, 1], [0, -70]);
const copiaOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
const vitrinaY = useTransform(scrollYProgress, [0, 1], [0, 90]);
const fondoY = useTransform(scrollYProgress, [0, 1], [0, 110]);

const entrada = {
    hidden: {},
    visible: {
        transition: { staggerChildren: 0.08, delayChildren: 0.05 },
    },
};

const pieza = {
    hidden: { opacity: 0, y: 20 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.65, ease: [0.22, 0.61, 0.36, 1] },
    },
};

function moverPuntero(evento: PointerEvent): void {
    if (evento.pointerType !== 'mouse' || !hero.value) return;
    const caja = hero.value.getBoundingClientRect();
    punteroX.set(evento.clientX / caja.width - 0.5);
    punteroY.set(evento.clientY / caja.height - 0.5);
}

function soltarPuntero(): void {
    punteroX.set(0);
    punteroY.set(0);
}

onMounted(() => {
    load();
    if (fondos.length === 0) return;
    // Arranca con el último (10.webp), igual que antes del cambio.
    fondo.value = fondos[indice.value] ?? '';
    // Precarga para que ningún fundido parpadee.
    for (const url of fondos) {
        const img = new Image();
        img.src = url;
    }
    // Entrada inicial con fundido.
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            encendido.value = true;
        });
    });
    // Sin rotación si el usuario pidió reducir el movimiento.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    intervalo = window.setInterval(rotar, INTERVALO_MS);
});

onUnmounted(() => {
    if (intervalo !== undefined) {
        window.clearInterval(intervalo);
        intervalo = undefined;
    }
    if (cambio !== undefined) {
        window.clearTimeout(cambio);
        cambio = undefined;
    }
});
</script>

<template>
    <div
        ref="hero"
        class="Hero"
        id="home"
        @pointermove="moverPuntero"
        @pointerleave="soltarPuntero"
    >
        <motion.div class="BgMove" :style="{ y: fondoY }" aria-hidden="true">
            <div class="Backdrop">
                <div class="Bg" :class="{ on: encendido }" :style="{ backgroundImage: fondo ? `url(${fondo})` : undefined }"></div>
            </div>
        </motion.div>
        <div class="Shade" aria-hidden="true"></div>

        <div class="Inner">
            <motion.div
                class="Copy"
                :style="{ y: copiaY, opacity: copiaOpacity }"
                :variants="entrada"
                initial="hidden"
                animate="visible"
            >
                <motion.div class="Topline" :variants="pieza">
                    <span class="BrandMark">
                        <img class="LogoBtn sl-float" src="../../../assets/logo-step-white.png" alt="StepLauncher" loading="eager" decoding="async" fetchpriority="high" @click="emite('clicLogo')">
                        <b>StepLauncher</b>
                    </span>
                    <a class="Pill" href="https://github.com/NovaStepStudio/StepLauncher/releases/latest" target="_blank" rel="noopener">
                        <span class="Dot"></span>
                        <span>{{ version ? `${version} disponible` : 'Nueva versión disponible' }}</span>
                        <IconArrowUpRight stroke="2" />
                    </a>
                </motion.div>

                <motion.h1 class="Title" :variants="pieza">
                    <span class="TitleLine">Tu Minecraft,</span>
                    <span class="Accent">sin vueltas.</span>
                </motion.h1>

                <motion.p class="Sub" :variants="pieza">
                    Versiones, mods, instancias y cuentas en un solo lugar. Nativa y gratis para Minecraft: Java Edition en Windows, macOS y Linux, con Android 15+ en desarrollo activo.
                </motion.p>

                <motion.div class="Buttons" :variants="pieza">
                    <RouterLink class="BtnPrimary" to="/download">
                        <IconDownload stroke="2" />
                        Descargar gratis
                    </RouterLink>
                    <a class="Btn" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                        <IconBrandGithub stroke="2" />
                        GitHub
                    </a>
                </motion.div>

                <motion.div class="Proof" :variants="pieza">
                    <span><IconBrandWindows stroke="2" /> Windows</span>
                    <span><IconBrandApple stroke="2" /> macOS</span>
                    <span><IconTerminal stroke="2" /> Linux</span>
                    <span class="Android"><IconBrandAndroid stroke="2" /> Android 15+ <i>en desarrollo</i></span>
                    <span><IconShieldCheck stroke="2" /> GPL-3.0</span>
                </motion.div>
            </motion.div>

            <motion.div class="Showcase" :style="{ y: vitrinaY }">
                <div class="Halo" aria-hidden="true"></div>
                <motion.div
                    class="Window"
                    :style="{ rotateX: inclinacionX, rotateY: inclinacionY }"
                    :initial="{ opacity: 0, scale: 0.94, y: 34 }"
                    :animate="{ opacity: 1, scale: 1, y: 0 }"
                    :transition="{ duration: 0.85, delay: 0.18, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <div class="WindowShot">
                        <img :src="captura" alt="Menú principal de StepLauncher" loading="eager" decoding="async" fetchpriority="high">
                    </div>
                </motion.div>
            </motion.div>
        </div>

        <a class="ScrollCue" href="#stack" aria-label="Ver más">
            <span>Descubrí más</span>
            <i></i>
        </a>
    </div>
</template>

<style scoped lang="scss">
.Hero{
    position: relative;
    width: 100%;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 7rem 0 5rem 0;
    background: #000;
    overflow: clip;
    isolation: isolate;
    z-index: 1;
    // La capa que se mueve con el scroll va sobredimensionada para que el
    // desplazamiento nunca deje ver el borde negro de la sección.
    .BgMove{
        position: absolute;
        inset: -10% 0;
        z-index: -3;
        pointer-events: none;
    }
    .Backdrop{
        position: absolute;
        inset: 0;
        overflow: hidden;
        .Bg{
            position: absolute;
            inset: -6% 0;
            width: 100%;
            height: 112%;
            background-position: center center;
            background-size: cover;
            mask: linear-gradient(180deg, #000 0%, #0009 48%, transparent 94%);
            opacity: 0;
            transition: opacity .65s ease;
            filter: blur(4px);
            animation: sl-hero-zoom 18s ease-in-out infinite alternate;
            pointer-events: none;
            &.on{
                opacity: 1;
            }
        }
    }
    .Shade{
        position: absolute;
        inset: 0;
        z-index: -2;
        background:
            linear-gradient(90deg, #000 0%, #000000c2 38%, #00000066 72%, #0000009e 100%),
            linear-gradient(0deg, #000 0%, transparent 46%),
            radial-gradient(ellipse 70% 60% at 72% 42%, transparent 0%, #00000080 100%);
        pointer-events: none;
    }
    .Inner{
        position: relative;
        z-index: 2;
        width: min(calc(100% - 4rem), 78rem);
        margin: auto;
        display: grid;
        grid-template-columns: minmax(0, .94fr) minmax(0, 1.06fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 5rem);
    }
    .Copy{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        text-align: left;
        gap: 1.15rem;
        max-width: 36rem;
    }
    .Topline{
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: .65rem;
        .BrandMark{
            display: flex;
            align-items: center;
            gap: .55rem;
            .LogoBtn{
                width: 2.4rem;
                height: 2.4rem;
                object-fit: contain;
                cursor: pointer;
                border-radius: .5rem;
            }
            b{
                font-family: 'Lexend';
                font-size: 1rem;
                font-weight: 600;
                letter-spacing: -.01em;
            }
        }
        .Pill{
            display: flex;
            align-items: center;
            gap: .4rem;
            padding: .32rem .65rem .32rem .5rem;
            border-radius: 99rem;
            border: 1px solid #ffffff24;
            background: #ffffff0a;
            color: #ffffffbd;
            font-size: .7rem;
            text-decoration: none;
            transition: background 150ms, border-color 150ms, color 150ms;
            .Dot{
                width: .4rem;
                height: .4rem;
                border-radius: 99rem;
                background: #7ee787;
                box-shadow: 0 0 0 3px #7ee7871f;
            }
            svg{
                width: .85rem;
                height: .85rem;
                opacity: .6;
            }
            &:hover{
                background: #ffffff12;
                border-color: #ffffff3d;
                color: #fff;
            }
        }
    }
    .Title{
        display: flex;
        flex-direction: column;
        gap: .05em;
        margin: .2rem 0 0 0;
        font-family: 'Lexend';
        font-size: clamp(2.6rem, 5.2vw, 4.5rem);
        font-weight: 650;
        line-height: .98;
        letter-spacing: -.045em;
        .TitleLine{
            color: #fff;
        }
        .Accent{
            color: transparent;
            background: linear-gradient(180deg, #fff 16%, #8c8c8c 100%);
            -webkit-background-clip: text;
            background-clip: text;
        }
    }
    .Sub{
        margin: 0;
        max-width: 31rem;
        font-size: clamp(.92rem, 1.1vw, 1.02rem);
        line-height: 1.7;
        color: #ffffffa3;
    }
    .Buttons{
        display: flex;
        flex-wrap: wrap;
        gap: .6rem;
        margin-top: .2rem;
        a{
            display: flex;
            justify-content: center;
            align-items: center;
            gap: .5rem;
            padding: .78rem 1.35rem;
            border-radius: .6rem;
            font-size: .86rem;
            font-weight: 600;
            text-decoration: none;
            transition: filter 150ms, background 150ms, border-color 150ms, transform 150ms;
            svg{
                width: 1.1rem;
                height: 1.1rem;
            }
            &:focus-visible{
                outline: 2px solid #ffffff80;
                outline-offset: 3px;
            }
        }
        .BtnPrimary{
            background: #fff;
            color: #000;
            border: 1px solid #fff;
            box-shadow: 0 10px 30px -12px #ffffff80;
            &:hover{
                filter: brightness(.86);
                transform: translateY(-2px);
            }
        }
        .Btn{
            background: #ffffff0d;
            color: #fff;
            border: 1px solid #ffffff26;
            &:hover{
                background: #ffffff18;
                border-color: #ffffff3d;
                transform: translateY(-2px);
            }
        }
    }
    .Proof{
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: .55rem 1.1rem;
        margin-top: .35rem;
        font-size: .72rem;
        color: #ffffff7a;
        span{
            display: flex;
            align-items: center;
            gap: .35rem;
            svg{
                width: .95rem;
                height: .95rem;
                opacity: .75;
            }
            i{
                font-style: normal;
                font-size: .6rem;
                text-transform: uppercase;
                letter-spacing: .06em;
                color: #7ee787c7;
            }
        }
    }
    .Showcase{
        position: relative;
        perspective: 1400px;
        min-width: 0;
    }
    .Halo{
        position: absolute;
        inset: -12% -8%;
        background: radial-gradient(ellipse at 60% 40%, #ffffff24 0%, #ffffff0a 34%, transparent 68%);
        filter: blur(34px);
        opacity: .75;
        pointer-events: none;
        z-index: -1;
    }
    .Window{
        position: relative;
        border-radius: .25rem;
        border: 1px solid #ffffff1f;
        background: #0b0b0d;
        box-shadow: 0 45px 90px -35px #000, 0 0 0 1px #ffffff0a inset;
        overflow: hidden;
        transform-style: preserve-3d;
        will-change: transform;
    }
    .WindowShot{
        position: relative;
        aspect-ratio: 1366 / 738;
        background: #000;
        img{
            display: block;
            width: 100%;
            height: 100%;
            object-fit: cover;
        }
    }
    .ScrollCue{
        position: absolute;
        left: 50%;
        bottom: 1.4rem;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: .45rem;
        color: #ffffff5c;
        font-size: .65rem;
        text-decoration: none;
        z-index: 3;
        transition: color 150ms;
        i{
            width: 1px;
            height: 2rem;
            background: linear-gradient(#ffffff66, transparent);
            position: relative;
            overflow: hidden;
            &::after{
                content: '';
                position: absolute;
                top: -100%;
                left: 0;
                width: 100%;
                height: 100%;
                background: #fff;
                animation: sl-cue 2.2s ease-in-out infinite;
            }
        }
        &:hover{
            color: #ffffffb3;
        }
    }
}
@media (max-width: 1000px){
    .Hero{
        min-height: auto;
        padding: 6rem 0 4rem 0;
        .Shade{
            background:
                linear-gradient(180deg, #000000b8 0%, #000 58%),
                radial-gradient(ellipse 90% 60% at 50% 25%, #ffffff0f 0%, transparent 70%);
        }
        .Inner{
            grid-template-columns: 1fr;
            width: min(calc(100% - 3rem), 38rem);
            gap: 2.5rem;
        }
        .Copy{
            align-items: center;
            text-align: center;
            max-width: 100%;
        }
        .Topline{
            justify-content: center;
        }
        .Title{
            font-size: clamp(2.3rem, 8vw, 3.4rem);
        }
        .Sub{
            max-width: 31rem;
        }
        .Buttons,
        .Proof{
            justify-content: center;
        }
        .Showcase{
            width: 100%;
        }
        .ScrollCue{
            display: none;
        }
    }
}
@media (max-width: 600px){
    .Hero{
        padding: 5.5rem 0 3rem 0;
        .Inner{
            width: calc(100% - 2rem);
        }
        .Copy{
            gap: .95rem;
        }
        .Title{
            font-size: clamp(2.05rem, 10vw, 2.7rem);
        }
        .Sub{
            font-size: .88rem;
        }
        .Buttons{
            flex-direction: column;
            align-items: stretch;
            width: min(100%, 22rem);
            a{
                width: 100%;
                padding: .85rem 1.3rem;
            }
        }
        .Proof{
            gap: .45rem .9rem;
            font-size: .68rem;
        }
    }
}
@keyframes sl-hero-zoom{
    from{ transform: scale(1); }
    to{ transform: scale(1.07); }
}
@keyframes sl-cue{
    0%{ top: -100%; }
    55%{ top: 100%; }
    100%{ top: 100%; }
}
</style>
