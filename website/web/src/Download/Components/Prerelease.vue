<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { IconAlertTriangle, IconArrowRight, IconChevronDown, IconFlask2 } from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { channelOf, useReleases, type GithubRelease } from '@/Common/Composables/useReleases';
import ReleaseCard from './ReleaseCard.vue';

const { stable, betas, alphas, loading, load } = useReleases();
const showPrevias = ref(false);

// Solo las 2 previas más nuevas (sin repetir el tag estable de arriba).
// El resto vive en los releases de GitHub.
const previas = computed(() => {
    const todas = [...betas.value, ...alphas.value].filter((r) => r.tag !== stable.value?.tag);
    todas.sort((a, b) => Date.parse(b.publishedAt || '') - Date.parse(a.publishedAt || ''));
    return todas.slice(0, 2);
});

function badgeDe(r: GithubRelease): string {
    return channelOf(r.tag, r.prerelease) === 'alpha' ? 'Alpha' : 'Beta';
}

onMounted(() => load());
</script>

<template>
    <section class="Previas">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 22 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconFlask2 stroke="2" />
                    Versiones previas
                </span>
                <h2>Probá lo nuevo antes que nadie.</h2>
                <p>Betas y alphas para curiosos. Si solo querés jugar, quedate con la estable de arriba.</p>
            </motion.div>

            <button class="Toggle" type="button" :aria-expanded="showPrevias" @click="showPrevias = !showPrevias">
                <IconFlask2 stroke="2" />
                <span>{{ showPrevias ? 'Ocultar versiones previas' : 'Mostrar versiones previas' }}</span>
                <IconChevronDown stroke="2" class="Chevron" :class="{ open: showPrevias }" />
            </button>

            <div class="Collapse" :class="{ open: showPrevias }">
                <div class="CollapseInner">
                    <div class="BetaBody">
                        <div class="Warn">
                            <IconAlertTriangle stroke="2" />
                            <p>Las betas y alphas pueden tener errores: sirven para probar lo nuevo, no para jugar en serio todos los días.</p>
                        </div>
                        <p v-if="loading" class="State">Buscando previas en GitHub…</p>
                        <template v-else-if="previas.length > 0">
                            <ReleaseCard v-for="p in previas" :key="p.tag" :release="p" :badge="badgeDe(p)" />
                            <a class="AllHistory" href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">
                                Ver todos los releases en GitHub
                                <IconArrowRight stroke="2" />
                            </a>
                        </template>
                        <p v-else class="State">No hay previas por ahora. Cuando haya, aparecen acá.</p>
                    </div>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Previas{
    @include seccion;
    padding-top: 1rem;
    background: #000;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.4rem;
    }
    .Head{
        @include cabecera;
        align-items: center;
        text-align: center;
        max-width: 42rem;
    }
    .Toggle{
        display: inline-flex;
        align-items: center;
        gap: .5rem;
        padding: .68rem 1.15rem;
        border-radius: 99rem;
        border: 1px solid #ffffff22;
        background: #ffffff08;
        color: #fff;
        font-family: inherit;
        font-size: .82rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 150ms, border-color 150ms;
        svg{
            width: 1.05rem;
            height: 1.05rem;
        }
        .Chevron{
            transition: rotate 200ms ease;
            &.open{
                rotate: 180deg;
            }
        }
        &:hover{
            background: #ffffff12;
            border-color: #ffffff30;
        }
        &:focus-visible{
            outline: 2px solid #ffffff80;
            outline-offset: 2px;
        }
    }
    .Collapse{
        width: 100%;
    }
    .BetaBody{
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
        width: 100%;
        max-width: 60rem;
        margin-inline: auto;
    }
    .Warn{
        display: flex;
        align-items: flex-start;
        gap: .7rem;
        padding: .9rem 1rem;
        border: 1px solid #ffa6572e;
        border-radius: .8rem;
        background: #ffa65708;
        svg{
            width: 1.1rem;
            height: 1.1rem;
            margin-top: .15rem;
            color: #ffa657;
            flex-shrink: 0;
        }
        p{
            margin: 0;
            font-size: .8rem;
            line-height: 1.6;
            color: #ffffffa8;
        }
    }
    .State{
        margin: 0;
        font-size: .85rem;
        color: #ffffff66;
    }
    .AllHistory{
        display: inline-flex;
        align-items: center;
        gap: .35rem;
        align-self: center;
        font-size: .8rem;
        font-weight: 600;
        color: #ffffffa8;
        text-decoration: none;
        transition: color 150ms, gap 150ms;
        svg{
            width: 1rem;
            height: 1rem;
        }
        &:hover{
            color: #fff;
            gap: .5rem;
        }
    }
}
@include movil(600px){
    .Previas{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
        }
        .Toggle{
            width: 100%;
            justify-content: center;
        }
        .BetaBody{
            gap: .8rem;
        }
    }
}
</style>
