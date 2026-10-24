<script setup lang="ts">
// Tarjeta de evidencia para el FAQ de seguridad: captura del análisis,
// veredicto en una línea y enlace opcional al reporte completo.
// El enlace es opcional porque el aviso de SmartScreen no tiene reporte.
defineProps<{
    captura: string;
    alt: string;
    veredicto: string;
    pie: string;
    url?: string;
    urlTexto?: string;
}>();
</script>

<template>
    <figure class="Reporte">
        <img :src="captura" :alt="alt" loading="lazy" decoding="async">
        <figcaption>
            <b>{{ veredicto }}</b>
            <span>{{ pie }}</span>
            <a v-if="url" :href="url" target="_blank" rel="noopener">{{ urlTexto ?? url }}</a>
        </figcaption>
    </figure>
</template>

<style scoped lang="scss">
.Reporte{
    display: flex;
    flex-direction: column;
    gap: .7rem;
    margin: .8rem 0;
    padding: .8rem;
    border-radius: .7rem;
    border: 1px solid #ffffff14;
    background: #ffffff08;
    img{
        width: 100%;
        border-radius: .5rem;
        border: 1px solid #ffffff18;
        object-fit: contain;
        background: #000;
    }
    figcaption{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .3rem;
        b{
            font-size: .8rem;
            font-family: 'Lexend';
            line-height: 1.5;
        }
        span{
            font-size: .72rem;
            opacity: .55;
            line-height: 1.6;
        }
        a{
            font-size: .78rem;
            font-weight: 600;
            color: #fff;
        }
    }
}
</style>
