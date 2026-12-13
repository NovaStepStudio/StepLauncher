<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { IconArrowUpRight, IconDeviceDesktop } from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { useReleases } from '@/Common/Composables/useReleases';
import ReleaseCard from './ReleaseCard.vue';

const { stable, prerelease, loading, error, load } = useReleases();
const shown = computed(() => stable.value ?? prerelease.value);
const isBeta = computed(() => !stable.value && !!prerelease.value);

onMounted(() => load());
</script>

<template>
    <section class="Stable" id="stable">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconDeviceDesktop stroke="2" />
                    Escritorio
                </span>
                <h2>La versión recomendada.</h2>
                <p>Descargás directo desde GitHub. Elegí tu sistema y bajá el instalador de la última versión estable.</p>
            </motion.div>

            <p v-if="loading" class="State">Buscando la última versión en GitHub…</p>
            <div v-else-if="error" class="StateCard">
                <b>{{ error }}</b>
                <a class="Btn" href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">
                    Ir a los releases
                    <IconArrowUpRight stroke="2" />
                </a>
            </div>
            <motion.div
                v-else-if="shown"
                :initial="{ opacity: 0, y: 28 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.65, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <ReleaseCard :release="shown" :badge="isBeta ? 'Beta' : 'Estable'" />
            </motion.div>
            <div v-else class="StateCard">
                <b>Todavía no hay releases publicados.</b>
                <a class="Btn" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                    Ver el repo
                    <IconArrowUpRight stroke="2" />
                </a>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Stable{
    @include seccion;
    padding-top: 1rem;
    scroll-margin-top: 6rem;
    background: #000;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 1.6rem;
    }
    .Head{
        @include cabecera;
        max-width: 42rem;
    }
    .State{
        margin: 0;
        font-size: .86rem;
        color: #ffffff66;
    }
    .StateCard{
        @include tarjeta;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 1rem;
        padding: 1.4rem;
        background: #070708;
        b{
            font-family: 'Lexend';
            font-size: .92rem;
            font-weight: 600;
        }
        .Btn{
            display: inline-flex;
            align-items: center;
            gap: .4rem;
            padding: .62rem 1.15rem;
            border-radius: 99rem;
            border: 1px solid #ffffff22;
            background: #ffffff0a;
            color: #fff;
            font-size: .82rem;
            font-weight: 600;
            text-decoration: none;
            transition: background 150ms, transform 150ms;
            svg{
                width: 1rem;
                height: 1rem;
            }
            &:hover{
                background: #ffffff16;
                transform: translateY(-1px);
            }
        }
    }
}
@include movil(600px){
    .Stable{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
        }
    }
}
</style>
