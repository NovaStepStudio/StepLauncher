<script setup lang="ts">
import { IconArrowRight, IconBox, IconDownload, IconPlayerPlay, IconShieldCheck, IconRoute } from '@tabler/icons-vue';
import { motion } from 'motion-v';
</script>

<template>
    <section class="HowItWorks">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconRoute stroke="2" />
                    Cómo funciona
                </span>
                <h2>De la descarga a jugar en minutos.</h2>
                <p>Descarga oficial, cuenta con Yggdrasil y tu instancia lista: instalás, armás y jugás.</p>
            </motion.div>

            <div class="Steps">
                <motion.article
                    class="Step"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="Num">01</span>
                    <span class="StepIcon"><IconDownload stroke="2" /></span>
                    <div class="StepTxt">
                        <b>Descargá la app</b>
                        <small>Windows, Linux o macOS desde la sección de descarga. Es instalar y abrir: la primera vez, una bienvenida guiada te deja todo listo.</small>
                    </div>
                </motion.article>

                <motion.article
                    class="Step"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, delay: 0.08, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="Num">02</span>
                    <span class="StepIcon"><IconBox stroke="2" /></span>
                    <div class="StepTxt">
                        <b>Creá tu instancia</b>
                        <small>El juego se descarga desde fuentes oficiales junto al Java que corresponda y, si querés, un modloader: Forge, Fabric, Quilt o NeoForge. Cada instancia guarda su propia configuración.</small>
                    </div>
                </motion.article>

                <motion.article
                    class="Step"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, delay: 0.16, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="Num">03</span>
                    <span class="StepIcon"><IconPlayerPlay stroke="2" /></span>
                    <div class="StepTxt">
                        <b>Jugá</b>
                        <small>Jugá offline sin verificar tu identidad, o entrá en modo online con tu cuenta StepLauncher (Yggdrasil público) o un servidor externo. Si algo falla, el historial te dice qué pasó en español, sin códigos crípticos.</small>
                    </div>
                </motion.article>
            </div>

            <motion.div
                class="Note"
                :initial="{ opacity: 0, y: 22 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="NoteIcon"><IconShieldCheck stroke="2" /></span>
                <div class="NoteTxt">
                    <b>Descarga oficial y proyecto independiente</b>
                    <p>StepLauncher descarga y ejecuta Minecraft: Java Edition y los modloaders desde fuentes oficiales, siguiendo las políticas de Mojang y Microsoft. No vende el juego ni otorga licencias, no es cuenta premium y no está afiliado a Mojang Studios ni a Microsoft. Es gratuito, con el código a la vista bajo GPL-3.0.</p>
                    <RouterLink class="NoteLink" to="/download">
                        Descargar StepLauncher
                        <IconArrowRight stroke="2" />
                    </RouterLink>
                </div>
            </motion.div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.HowItWorks{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 2rem;
    }
    .Head{
        @include cabecera;
        max-width: 44rem;
    }
    .Steps{
        position: relative;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: .85rem;
        &::before{
            content: '';
            position: absolute;
            top: 2.05rem;
            left: 16%;
            right: 16%;
            height: 1px;
            background: #ffffff14;
            pointer-events: none;
        }
    }
    .Step{
        @include tarjeta;
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: .85rem;
        padding: 1.35rem 1.1rem 1.15rem 1.1rem;
        background: #ffffff04;
        transition: background 160ms, border-color 160ms, transform 160ms;
        &:hover{
            background: #ffffff07;
            border-color: #ffffff20;
            transform: translateY(-2px);
        }
        .Num{
            position: relative;
            z-index: 1;
            display: flex;
            justify-content: center;
            align-items: center;
            width: 3.4rem;
            height: 3.4rem;
            border-radius: 99rem;
            border: 1px solid #ffffff24;
            background: #050506;
            font-family: 'Lexend';
            font-size: .92rem;
            font-weight: 700;
            letter-spacing: .04em;
            color: #fff;
            box-shadow: 0 0 0 .45rem #000;
        }
        .StepIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.1rem;
            height: 2.1rem;
            border-radius: .55rem;
            border: 1px solid #ffffff14;
            background: #ffffff07;
            svg{
                width: 1.05rem;
                height: 1.05rem;
                opacity: .85;
            }
        }
        .StepTxt{
            display: flex;
            flex-direction: column;
            gap: .35rem;
            b{
                font-family: 'Lexend';
                font-size: .95rem;
                font-weight: 600;
            }
            small{
                font-size: .78rem;
                line-height: 1.6;
                color: #ffffff78;
            }
        }
    }
    .Note{
        @include tarjeta;
        display: flex;
        align-items: flex-start;
        gap: .8rem;
        padding: 1.05rem 1.1rem;
        background: #070708;
        .NoteIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.2rem;
            height: 2.2rem;
            border-radius: .6rem;
            border: 1px solid #ffffff16;
            background: #ffffff08;
            flex-shrink: 0;
            svg{
                width: 1.1rem;
                height: 1.1rem;
                opacity: .88;
            }
        }
        .NoteTxt{
            display: flex;
            flex-direction: column;
            gap: .3rem;
            b{
                font-family: 'Lexend';
                font-size: .86rem;
                font-weight: 600;
            }
            p{
                margin: 0;
                font-size: .78rem;
                line-height: 1.65;
                color: #ffffff82;
            }
            .NoteLink{
                display: inline-flex;
                align-items: center;
                gap: .35rem;
                margin-top: .35rem;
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
                    gap: .5rem;
                }
            }
        }
    }
}
@include movil(800px){
    .HowItWorks{
        .Steps{
            grid-template-columns: 1fr;
            max-width: 32rem;
            &::before{
                display: none;
            }
        }
        .Step{
            flex-direction: row;
            align-items: flex-start;
            text-align: left;
            .Num{
                width: 2.8rem;
                height: 2.8rem;
                font-size: .8rem;
                box-shadow: none;
                flex-shrink: 0;
            }
            .StepIcon{
                display: none;
            }
            .StepTxt{
                padding-top: .25rem;
            }
        }
    }
}
@include movil(600px){
    .HowItWorks{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.6rem;
        }
        .Note{
            padding: .95rem;
        }
    }
}
</style>
