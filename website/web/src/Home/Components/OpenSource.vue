<script setup lang="ts">
import { computed, onMounted } from 'vue';
import {
    IconArrowUpRight,
    IconBrandGithub,
    IconCircleCheck,
    IconGitFork,
    IconScale,
    IconStar,
    IconTerminal2,
    IconUsers,
} from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { useReleases } from '@/Common/Composables/useReleases';

const { repo, downloads, load } = useReleases();

const formato = new Intl.NumberFormat('es-AR');
const estrellas = computed(() => (repo.value.stars > 0 ? formato.format(repo.value.stars) : '—'));
const descargas = computed(() =>
    typeof downloads.value === 'number' && downloads.value > 0 ? formato.format(downloads.value) : '—',
);

const comandos = [
    'git clone https://github.com/NovaStepStudio/StepLauncher.git',
    'cd StepLauncher/launcher',
    '# desarrollo',
    'wails3 dev',
    '# compilar',
    'wails3 build',
];

const pilares = [
    {
        icono: IconScale,
        titulo: 'Licencia GPL-3.0',
        texto: 'Libre para usar, estudiar, modificar y compartir mejoras.',
    },
    {
        icono: IconTerminal2,
        titulo: 'Sin cajas negras',
        texto: 'Go + Vue + Wails v3 en un monorepo de cuatro subproyectos.',
    },
    {
        icono: IconUsers,
        titulo: 'Desarrollo público',
        texto: 'Releases, changelog y decisiones del proyecto a la vista.',
    },
];

onMounted(() => load());
</script>

<template>
    <section class="OpenSource" id="about">
        <div class="Container">
            <div class="Head">
                <span class="Tag">
                    <IconBrandGithub stroke="2" />
                    Open Source
                </span>
                <h2>Código abierto, sin letra chica.</h2>
                <p>
                    StepLauncher es gratis y de código abierto bajo GPL-3.0. La app, la web, la API y el servidor
                    Yggdrasil viven en el mismo repositorio: podés leerlos, compilarlos y abrir un issue cuando algo
                    no cierra.
                </p>
            </div>

            <div class="Layout">
                <motion.div
                    class="Repo"
                    :initial="{ opacity: 0, y: 22 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <div class="RepoHead">
                        <span class="RepoIcon"><IconBrandGithub stroke="2" /></span>
                        <div class="RepoName">
                            <b>NovaStepStudio / StepLauncher</b>
                            <small>Repositorio público · GPL-3.0</small>
                        </div>
                        <span class="RepoState">Público</span>
                    </div>

                    <div class="RepoMeta">
                        <span><IconStar stroke="2" /> {{ estrellas }} estrellas</span>
                        <span><IconGitFork stroke="2" /> Go + Vue + Wails v3</span>
                        <span class="SoloEscritorio"><IconCircleCheck stroke="2" /> {{ descargas }} descargas</span>
                    </div>

                    <div class="Code">
                        <div class="CodeHead">
                            <IconTerminal2 stroke="2" />
                            <span>ejecutar desde el código</span>
                        </div>
                        <div class="CodeBody">
                            <span v-for="(linea, i) in comandos" :key="linea">
                                <em>{{ i + 1 }}</em>
                                <code :class="{ Comentario: linea.startsWith('#') }">{{ linea }}</code>
                            </span>
                        </div>
                    </div>

                    <div class="RepoFoot">
                        <a class="RepoLink" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                            Ver repositorio
                            <IconArrowUpRight stroke="2" />
                        </a>
                        <small>Cuatro subproyectos: launcher, website, api y yggdrasil.</small>
                    </div>
                </motion.div>

                <div class="Side">
                    <motion.article
                        v-for="(pilar, i) in pilares"
                        :key="pilar.titulo"
                        class="Pilar"
                        :initial="{ opacity: 0, x: 18 }"
                        :while-in-view="{ opacity: 1, x: 0 }"
                        :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                        :transition="{ duration: 0.45, delay: i * 0.06, ease: [0.22, 0.61, 0.36, 1] }"
                    >
                        <span class="PilarIcon"><component :is="pilar.icono" stroke="2" /></span>
                        <div class="PilarTxt">
                            <b>{{ pilar.titulo }}</b>
                            <small>{{ pilar.texto }}</small>
                        </div>
                    </motion.article>

                    <div class="Buttons">
                        <RouterLink class="BtnPrimary" to="/about">
                            Cómo funciona
                        </RouterLink>
                        <a class="Btn" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                            <IconBrandGithub stroke="2" />
                            GitHub
                        </a>
                    </div>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../Styles/Home' as *;

.OpenSource{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 2.4rem;
    }
    .Head{
        @include cabecera;
        max-width: 42rem;
    }
    .Layout{
        display: grid;
        grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
        align-items: start;
        gap: clamp(1.4rem, 3.5vw, 2.8rem);
    }
    .Repo{
        @include tarjeta;
        display: flex;
        flex-direction: column;
        background: #070708;
        overflow: hidden;
    }
    .RepoHead{
        display: flex;
        align-items: center;
        gap: .7rem;
        padding: 1rem 1.1rem;
        border-bottom: 1px solid #ffffff10;
        .RepoIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.2rem;
            height: 2.2rem;
            border-radius: .55rem;
            border: 1px solid #ffffff14;
            background: #ffffff07;
            flex-shrink: 0;
            svg{
                width: 1.1rem;
                height: 1.1rem;
                opacity: .85;
            }
        }
        .RepoName{
            display: flex;
            flex-direction: column;
            gap: .1rem;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .84rem;
                font-weight: 600;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            small{
                font-size: .68rem;
                color: #ffffff5e;
            }
        }
        .RepoState{
            margin-left: auto;
            padding: .2rem .55rem;
            border-radius: 99rem;
            border: 1px solid #ffffff1c;
            background: #ffffff07;
            font-size: .62rem;
            color: #ffffff8c;
            flex-shrink: 0;
        }
    }
    .RepoMeta{
        display: flex;
        flex-wrap: wrap;
        gap: .4rem .9rem;
        padding: .7rem 1.1rem;
        border-bottom: 1px solid #ffffff10;
        span{
            display: flex;
            align-items: center;
            gap: .3rem;
            font-size: .68rem;
            color: #ffffff70;
            svg{
                width: .9rem;
                height: .9rem;
                opacity: .65;
            }
        }
        .SoloEscritorio{
            color: #ffffff8c;
        }
    }
    .Code{
        margin: .9rem 1.1rem 0 1.1rem;
        border: 1px solid #ffffff10;
        border-radius: .6rem;
        background: #000;
        overflow: hidden;
    }
    .CodeHead{
        display: flex;
        align-items: center;
        gap: .4rem;
        padding: .5rem .75rem;
        border-bottom: 1px solid #ffffff0f;
        font-size: .62rem;
        text-transform: uppercase;
        letter-spacing: .1em;
        color: #ffffff4f;
        svg{
            width: .85rem;
            height: .85rem;
            opacity: .7;
        }
    }
    .CodeBody{
        display: flex;
        flex-direction: column;
        gap: .1rem;
        padding: .75rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        span{
            display: flex;
            align-items: baseline;
            gap: .7rem;
            font-size: .74rem;
            line-height: 1.7;
            white-space: nowrap;
            overflow-x: auto;
            scrollbar-width: none;
            &::-webkit-scrollbar{
                display: none;
            }
            em{
                font-style: normal;
                color: #ffffff2e;
                user-select: none;
            }
            code{
                color: #ffffffa6;
                &.Comentario{
                    color: #ffffff45;
                }
            }
        }
    }
    .RepoFoot{
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: .5rem 1rem;
        padding: 1rem 1.1rem;
        small{
            font-size: .66rem;
            color: #ffffff4f;
        }
        .RepoLink{
            display: inline-flex;
            align-items: center;
            gap: .35rem;
            font-size: .78rem;
            font-weight: 600;
            color: #ffffffb8;
            text-decoration: none;
            transition: color 150ms, gap 150ms;
            svg{
                width: .95rem;
                height: .95rem;
            }
            &:hover{
                color: #fff;
                gap: .55rem;
            }
        }
    }
    .Side{
        display: flex;
        flex-direction: column;
        gap: .6rem;
    }
    .Pilar{
        @include tarjeta;
        display: flex;
        align-items: flex-start;
        gap: .7rem;
        padding: .85rem .9rem;
        background: #ffffff04;
        .PilarIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 1.9rem;
            height: 1.9rem;
            border-radius: .5rem;
            border: 1px solid #ffffff14;
            background: #ffffff07;
            flex-shrink: 0;
            svg{
                width: .95rem;
                height: .95rem;
                opacity: .82;
            }
        }
        .PilarTxt{
            display: flex;
            flex-direction: column;
            gap: .12rem;
            b{
                font-family: 'Lexend';
                font-size: .82rem;
                font-weight: 600;
            }
            small{
                font-size: .72rem;
                line-height: 1.55;
                color: #ffffff76;
            }
        }
    }
    .Buttons{
        display: flex;
        flex-wrap: wrap;
        gap: .55rem;
        margin-top: .35rem;
        a{
            display: inline-flex;
            justify-content: center;
            align-items: center;
            gap: .4rem;
            padding: .62rem 1.2rem;
            border-radius: .55rem;
            border: 1px solid transparent;
            font-size: .82rem;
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
}
@include movil(1000px){
    .OpenSource{
        .Layout{
            grid-template-columns: 1fr;
        }
        .RepoFoot{
            small{
                order: 2;
            }
        }
    }
}
@include movil(600px){
    .OpenSource{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.8rem;
        }
        .RepoHead{
            padding: .85rem .9rem;
        }
        .RepoMeta{
            padding: .6rem .9rem;
            gap: .35rem .7rem;
        }
        .Code{
            margin: .8rem .9rem 0 .9rem;
        }
        .CodeBody span{
            font-size: .68rem;
        }
        .RepoFoot{
            padding: .85rem .9rem;
        }
        .Buttons{
            a{
                flex: 1 1 auto;
            }
        }
    }
}
</style>
