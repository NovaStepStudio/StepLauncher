<script setup lang="ts">
import { IconDownload, IconPlayerPlay, IconRocket } from '@tabler/icons-vue';
import { motion } from 'motion-v';
</script>

<template>
    <section class="Steps">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconRocket stroke="2" />
                    Primeros pasos
                </span>
                <h2>En 3 pasos estás jugando.</h2>
                <p>Sin vueltas: instalás, descargás la versión que quieras y jugás. Nada de crear instancias a cada rato.</p>
            </motion.div>

            <div class="Cards">
                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="Num">01</span>
                    <span class="CardIcon"><IconDownload stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Descargá e instalá el launcher</b>
                        <small>Bajá el instalador de tu sistema y seguí la bienvenida guiada para configurarlo.</small>
                    </div>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, delay: 0.08, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="Num">02</span>
                    <span class="CardIcon"><IconRocket stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Descargá tu versión de Minecraft</b>
                        <small>Elegí la versión que quieras jugar — y un modloader si lo necesitás — sin vueltas.</small>
                    </div>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, delay: 0.16, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="Num">03</span>
                    <span class="CardIcon"><IconPlayerPlay stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Jugá</b>
                        <small>Un toque a Jugar y a jugar, con tu cuenta local u online lista.</small>
                    </div>
                </motion.article>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Steps{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2rem;
    }
    .Head{
        @include cabecera;
        align-items: center;
        text-align: center;
        max-width: 36rem;
    }
    .Cards{
        position: relative;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: .85rem;
        width: 100%;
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
    .Card{
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: .85rem;
        padding: 1.4rem 1.1rem 1.2rem 1.1rem;
        transition: background 160ms, border-color 160ms, transform 160ms;
        &:hover{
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
        .CardIcon{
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
        .CardTxt{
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
                color: #ffffff76;
            }
        }
    }
}
@include movil(800px){
    .Steps{
        .Cards{
            grid-template-columns: 1fr;
            max-width: 30rem;
            &::before{
                display: none;
            }
        }
        .Card{
            flex-direction: row;
            align-items: flex-start;
            text-align: left;
            padding: 1rem;
            .Num{
                width: 2.8rem;
                height: 2.8rem;
                font-size: .8rem;
                box-shadow: none;
                flex-shrink: 0;
            }
            .CardIcon{
                display: none;
            }
            .CardTxt{
                padding-top: .2rem;
            }
        }
    }
}
@include movil(600px){
    .Steps{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.6rem;
        }
    }
}
</style>
