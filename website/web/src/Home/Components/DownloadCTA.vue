<script setup lang="ts">
import { computed, onMounted } from 'vue';
import {
    IconArrowRight,
    IconBrandAndroid,
    IconBrandApple,
    IconBrandWindows,
    IconDownload,
    IconTerminal2,
} from '@tabler/icons-vue';
import { useVersion } from '@/Common/Composables/useVersion';
import { useReleases } from '@/Common/Composables/useReleases';

const { version, load: loadVersion } = useVersion();
const { downloads, load: loadReleases } = useReleases();

const formato = new Intl.NumberFormat('es-AR');
const descargas = computed(() =>
    typeof downloads.value === 'number' && downloads.value > 0 ? formato.format(downloads.value) : '—',
);

onMounted(() => {
    loadVersion();
    loadReleases();
});
</script>

<template>
    <section class="DownloadCTA" id="download">
        <div class="Container">
            <div class="Panel">
                <span class="Tag">
                    <IconDownload stroke="2" />
                    Descarga
                </span>
                <h2>Descargá, elegí tu versión y jugá.</h2>
                <p>
                    Instaladores para Windows, macOS y Linux. StepLauncher detecta Java, arma el entorno y te deja
                    jugar sin configurar nada a mano. Android 15+ sigue en desarrollo activo.
                </p>

                <div class="Actions">
                    <RouterLink class="BtnPrimary" to="/download">
                        <IconDownload stroke="2" />
                        {{ version ? `Descargar ${version}` : 'Descargar StepLauncher' }}
                        <IconArrowRight stroke="2" />
                    </RouterLink>
                    <a class="Btn" href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">
                        Ver releases
                    </a>
                </div>

                <p class="Mini">Gratis · GPL-3.0 · sin cuenta obligatoria</p>
            </div>

            <div class="Facts">
                <div class="Fact">
                    <small>Última versión</small>
                    <b>{{ version ? version : '—' }}</b>
                    <a href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">
                        Releases en GitHub
                        <IconArrowRight stroke="2" />
                    </a>
                </div>
                <div class="Fact">
                    <small>Plataformas</small>
                    <div class="Icons">
                        <span title="Windows"><IconBrandWindows stroke="2" /> Windows</span>
                        <span title="macOS"><IconBrandApple stroke="2" /> macOS</span>
                        <span title="Linux"><IconTerminal2 stroke="2" /> Linux</span>
                    </div>
                    <span class="Android"><IconBrandAndroid stroke="2" /> Android 15+ en desarrollo</span>
                </div>
                <div class="Fact">
                    <small>Descargas totales</small>
                    <b>{{ descargas }}</b>
                    <a href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                        Ver en GitHub
                        <IconArrowRight stroke="2" />
                    </a>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.DownloadCTA{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }
    .Panel{
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: .9rem;
        padding: clamp(2.2rem, 5vw, 3.6rem) 1.5rem;
        border: 1px solid #ffffff14;
        border-radius: 1.1rem;
        background: #070708;
        overflow: hidden;
        // Emblema Step de fondo: se funde con la sección por los cuatro
        // lados para que el arte no quede rebanado por los bordes.
        &::before{
            content: '';
            position: absolute;
            inset: 0;
            background: url('../../../assets/decorations/Step.jpg') center 30% / cover no-repeat;
            mask: radial-gradient(ellipse 62% 80% at 50% 40%, #000 10%, transparent 72%);
            filter: grayscale(1);
            opacity: .18;
            pointer-events: none;
        }
        &::after{
            content: '';
            position: absolute;
            top: -30%;
            left: 50%;
            width: 34rem;
            height: 24rem;
            max-width: 90vw;
            transform: translateX(-50%);
            background: radial-gradient(ellipse, #ffffff1a 0%, transparent 68%);
            filter: blur(20px);
            pointer-events: none;
        }
        > *{
            position: relative;
            z-index: 1;
        }
        .Tag{
            @include etiqueta;
        }
        h2{
            @include titulo;
            max-width: 34rem;
            font-size: clamp(1.9rem, 4vw, 3rem);
        }
        p{
            @include texto;
            max-width: 34rem;
        }
        .Actions{
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: .55rem;
            margin-top: .3rem;
            a{
                display: inline-flex;
                justify-content: center;
                align-items: center;
                gap: .45rem;
                padding: .72rem 1.4rem;
                border-radius: .55rem;
                border: 1px solid transparent;
                font-size: .85rem;
                font-weight: 600;
                text-decoration: none;
                transition: background 150ms, border-color 150ms, transform 150ms;
                svg{
                    width: 1.05rem;
                    height: 1.05rem;
                }
                &:hover{
                    transform: translateY(-1px);
                }
            }
            .BtnPrimary{
                background: #fff;
                color: #000;
                border-color: #fff;
                &:hover{
                    background: #e6e6e6;
                }
            }
            .Btn{
                background: #ffffff0a;
                color: #fff;
                border-color: #ffffff22;
                &:hover{
                    background: #ffffff16;
                }
            }
        }
        .Mini{
            font-size: .7rem;
            color: #ffffff4d;
        }
    }
    .Facts{
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        border: 1px solid #ffffff10;
        border-radius: .9rem;
        background: #ffffff04;
        overflow: hidden;
    }
    .Fact{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .4rem;
        padding: 1.1rem 1.2rem;
        min-width: 0;
        & + .Fact{
            border-left: 1px solid #ffffff10;
        }
        small{
            font-size: .64rem;
            text-transform: uppercase;
            letter-spacing: .1em;
            color: #ffffff4d;
        }
        b{
            font-family: 'Lexend';
            font-size: 1.35rem;
            font-weight: 600;
            line-height: 1;
            letter-spacing: -.02em;
        }
        a,
        .Android{
            display: inline-flex;
            align-items: center;
            gap: .3rem;
            font-size: .7rem;
            color: #ffffff70;
            text-decoration: none;
            svg{
                width: .9rem;
                height: .9rem;
                opacity: .7;
            }
        }
        a{
            transition: color 150ms, gap 150ms;
            &:hover{
                color: #fff;
                gap: .45rem;
            }
        }
        .Icons{
            display: flex;
            flex-wrap: wrap;
            gap: .4rem .7rem;
            span{
                display: inline-flex;
                align-items: center;
                gap: .3rem;
                font-size: .74rem;
                color: #ffffffa8;
                svg{
                    width: .95rem;
                    height: .95rem;
                    opacity: .8;
                }
            }
        }
        .Android{
            color: #7ee787c4;
        }
    }
}
@include movil(800px){
    .DownloadCTA{
        .Facts{
            grid-template-columns: 1fr;
        }
        .Fact + .Fact{
            border-left: 0;
            border-top: 1px solid #ffffff10;
        }
    }
}
@include movil(600px){
    .DownloadCTA{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
        }
        .Panel{
            border-radius: .9rem;
            h2{
                font-size: clamp(1.7rem, 8vw, 2.2rem);
            }
            p{
                font-size: .85rem;
            }
            .Actions{
                flex-direction: column;
                align-items: stretch;
                width: 100%;
                a{
                    width: 100%;
                }
            }
        }
        .Fact{
            padding: .95rem 1rem;
        }
    }
}
</style>
