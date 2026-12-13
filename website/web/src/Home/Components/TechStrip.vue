<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useReleases } from '@/Common/Composables/useReleases';

const { repo, downloads, load } = useReleases();

const formato = new Intl.NumberFormat('es-AR');

// El número sale del badge de GitHub (o, si falla, de la suma que ya
// calculó useReleases). Nunca se suma acá para no mostrar una cifra
// parcial mientras carga.
const descargasTxt = computed(() =>
    typeof downloads.value === 'number' && downloads.value > 0 ? formato.format(downloads.value) : '—',
);
const estrellasTxt = computed(() => (repo.value.stars > 0 ? formato.format(repo.value.stars) : '—'));

onMounted(() => load());
</script>

<template>
    <section class="TechStrip" id="stack" aria-label="Datos del proyecto">
        <div class="Container">
            <p class="Intro">Hecho por NovaStepStudio. Gratis, open source y sin registro obligatorio.</p>
            <div class="Stats">
                <div class="Stat">
                    <b>{{ descargasTxt }}</b>
                    <small>descargas totales</small>
                </div>
                <div class="Stat">
                    <b>{{ estrellasTxt }}</b>
                    <small>estrellas en GitHub</small>
                </div>
                <div class="Stat">
                    <b>GPL-3.0</b>
                    <small>licencia del proyecto</small>
                </div>
                <div class="Stat">
                    <b>3</b>
                    <small>plataformas de escritorio</small>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.TechStrip{
    position: relative;
    padding: 1.6rem 0;
    border-top: 1px solid #ffffff10;
    border-bottom: 1px solid #ffffff10;
    background: #000;
    .Container{
        @include contenedor;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 2rem;
    }
    .Intro{
        margin: 0;
        max-width: 22rem;
        font-size: .76rem;
        line-height: 1.6;
        color: #ffffff66;
    }
    .Stats{
        display: flex;
        align-items: center;
        gap: 2.2rem;
    }
    .Stat{
        display: flex;
        flex-direction: column;
        gap: .15rem;
        b{
            font-family: 'Lexend';
            font-size: 1.2rem;
            font-weight: 600;
            line-height: 1;
            letter-spacing: -.02em;
        }
        small{
            font-size: .66rem;
            color: #ffffff5c;
            white-space: nowrap;
        }
    }
}
@include movil(1000px){
    .TechStrip{
        .Container{
            flex-direction: column;
            align-items: flex-start;
            gap: 1.2rem;
        }
        .Stats{
            width: 100%;
            justify-content: space-between;
            gap: 1rem;
        }
    }
}
@include movil(600px){
    .TechStrip{
        padding: 1.4rem 0;
        .Container{
            width: calc(100% - 2rem);
        }
        .Stats{
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 1rem;
        }
        .Stat b{
            font-size: 1.05rem;
        }
        .Stat small{
            white-space: normal;
        }
    }
}
</style>
