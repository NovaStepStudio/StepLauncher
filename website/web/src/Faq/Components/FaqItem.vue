<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref } from 'vue';
import { IconChevronDown } from '@tabler/icons-vue';
import { FAQ_KEY, GRUPO_KEY } from '@/Faq/faq';

// Una pregunta en formato acordeón: cerrada por defecto, se expande al
// tocarla. Con búsqueda activa se abren solas las que coinciden para
// leerlas sin clics extra. Para agregar una basta copiar un bloque como
// este dentro del grupo que corresponda: el texto (pregunta + respuesta)
// entra solo al buscador, sin claves ni ids.
const props = defineProps<{
    pregunta: string;
}>();

const ctx = inject(FAQ_KEY, null);
const grupo = inject(GRUPO_KEY, '');
const bloque = ref<HTMLElement | null>(null);
const clave = Symbol('faq-item');
const texto = ref('');
const abierto = ref(false);

onMounted(() => {
    texto.value = `${props.pregunta} ${(bloque.value?.textContent ?? '').replace(/\s+/g, ' ')}`.toLowerCase();
    ctx?.items.set(clave, { grupo, texto: texto.value });
});
onUnmounted(() => ctx?.items.delete(clave));

const visible = computed(() => {
    if (!ctx) return true;
    const q = ctx.consulta.value.trim().toLowerCase();
    return q === '' || texto.value.includes(q);
});

// Buscando se despliega solo; sin búsqueda manda el clic del usuario.
const buscando = computed(() => (ctx?.consulta.value.trim() ?? '') !== '');
const expandido = computed(() => (visible.value && buscando.value) || abierto.value);

function alternar() {
    abierto.value = !abierto.value;
}
</script>

<template>
    <article v-show="visible" ref="bloque" class="Item" :class="{ open: expandido }">
        <button class="Cabecera" type="button" :aria-expanded="expandido" @click="alternar">
            <span class="Pregunta">{{ pregunta }}</span>
            <span class="Flecha"><IconChevronDown stroke="2" /></span>
        </button>
        <div class="Collapse" :class="{ open: expandido }">
            <div class="CollapseInner">
                <div class="ItemBody">
                    <slot />
                </div>
            </div>
        </div>
    </article>
</template>

<style scoped lang="scss">
.Item{
    display: flex;
    flex-direction: column;
    border-radius: .8rem;
    border: 1px solid #ffffff14;
    background: #ffffff08;
    overflow: hidden;
    transition: border-color 150ms, background 150ms;
    &:hover{
        border-color: #ffffff2e;
    }
    &.open{
        border-color: #ffffff38;
        background: #ffffff0d;
        .Flecha{
            transform: rotate(180deg);
            background: #fff;
            color: #000;
            border-color: #fff;
        }
    }
    .Cabecera{
        display: flex;
        align-items: center;
        gap: .8rem;
        width: 100%;
        padding: .95rem 1.1rem;
        border: 0;
        background: transparent;
        color: #fff;
        font-family: inherit;
        text-align: left;
        cursor: pointer;
        .Pregunta{
            flex: 1;
            min-width: 0;
            font-family: 'Lexend';
            font-size: .88rem;
            font-weight: 600;
            line-height: 1.5;
        }
        .Flecha{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 1.7rem;
            height: 1.7rem;
            flex-shrink: 0;
            border-radius: 99rem;
            border: 1px solid #ffffff25;
            background: #ffffff0d;
            transition: transform 200ms, background 150ms, color 150ms;
            svg{
                width: 1rem;
                height: 1rem;
            }
        }
    }
    .ItemBody{
        padding: 0 1.1rem 1.1rem 1.1rem;
        p{
            margin: 0 0 .6rem 0;
            font-size: .82rem;
            line-height: 1.7;
            opacity: .7;
            &:last-child{
                margin-bottom: 0;
            }
        }
        ul{
            margin: .5rem 0 .6rem 0;
            padding-left: 1.2rem;
            display: flex;
            flex-direction: column;
            gap: .4rem;
            &:last-child{
                margin-bottom: 0;
            }
            li{
                font-size: .82rem;
                line-height: 1.7;
                opacity: .7;
                b{
                    opacity: 1;
                }
            }
        }
        a{
            color: #fff;
        }
    }
}
</style>
