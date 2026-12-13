<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, provide } from 'vue';
import { FAQ_KEY, GRUPO_KEY, metaDelGrupo, visiblesDelGrupo } from '@/Faq/faq';

// Un tema del FAQ: agrupa bloques <FaqItem> bajo una cabecera con icono.
// Para agregar un tema basta copiar un bloque como este; el índice lateral
// y la tarjeta de temas lo toman solos por su id y título.
const props = defineProps<{
    id: string;
    titulo: string;
}>();

const ctx = inject(FAQ_KEY, null);
provide(GRUPO_KEY, props.id);

onMounted(() => ctx?.grupos.set(props.id, props.titulo));
onUnmounted(() => ctx?.grupos.delete(props.id));

const meta = computed(() => metaDelGrupo(props.id));
const visibles = computed(() => (ctx ? visiblesDelGrupo(ctx, props.id) : 0));
const mostrar = computed(() => !ctx || ctx.consulta.value.trim() === '' || visibles.value > 0);
</script>

<template>
    <section v-show="mostrar" :id="`grupo-${id}`" class="Group">
        <div class="GroupHead">
            <span class="Icon"><component :is="meta.icono" stroke="2" /></span>
            <div class="Titulos">
                <h2>{{ titulo }}</h2>
                <small v-if="meta.descripcion">{{ meta.descripcion }}</small>
            </div>
            <span class="Count">{{ visibles }} {{ visibles === 1 ? 'respuesta' : 'respuestas' }}</span>
        </div>
        <div class="Items">
            <slot />
        </div>
    </section>
</template>

<style scoped lang="scss">
.Group{
    display: flex;
    flex-direction: column;
    gap: .9rem;
    scroll-margin-top: 5rem;
    .GroupHead{
        display: flex;
        align-items: center;
        gap: .8rem;
        padding-bottom: .8rem;
        border-bottom: 1px solid #ffffff14;
        .Icon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.5rem;
            height: 2.5rem;
            flex-shrink: 0;
            border-radius: .7rem;
            border: 1px solid #ffffff16;
            background: #ffffff08;
            color: #fff;
            svg{
                width: 1.25rem;
                height: 1.25rem;
            }
        }
        .Titulos{
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: .15rem;
            flex: 1;
            min-width: 0;
            h2{
                margin: 0;
                font-family: 'Lexend';
                font-size: 1.15rem;
                font-weight: 650;
            }
            small{
                font-size: .75rem;
                opacity: .5;
                line-height: 1.5;
            }
        }
        .Count{
            flex-shrink: 0;
            font-size: .65rem;
            font-weight: 700;
            padding: .25rem .65rem;
            border-radius: 99rem;
            border: 1px solid #ffffff25;
            background: #ffffff0d;
            opacity: .75;
            white-space: nowrap;
        }
    }
    .Items{
        display: flex;
        flex-direction: column;
        gap: .6rem;
    }
}
</style>
