<script setup lang="ts">
import { IconArrowRight, IconDeviceGamepad2, IconFingerprint, IconKey, IconServer, IconShirt, IconShieldCheck } from '@tabler/icons-vue';
import { motion } from 'motion-v';
import { capturaEn } from '@/Common/Composables/capturas';

const captura = capturaEn('Playing', 0);
</script>

<template>
    <section class="Yggdrasil">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconFingerprint stroke="2" />
                    Yggdrasil público
                </span>
                <h2>Tu cuenta, tu identidad en el juego.</h2>
                <p>StepLauncher incluye un servicio de autenticación compatible con Yggdrasil y abierto a todos: sirve para entrar a servidores que lo acepten y para que cualquier servidor lo adopte.</p>

                <figure class="Shot">
                    <img :src="captura" alt="StepLauncher en juego con la cuenta iniciada" loading="lazy" decoding="async">
                    <figcaption>Tu nombre, UUID, skin y capa viajan con tu cuenta.</figcaption>
                </figure>

                <div class="Note">
                    <span class="NoteIcon"><IconShieldCheck stroke="2" /></span>
                    <div class="NoteTxt">
                        <b>Sin enviar tu cuenta a donde no debe</b>
                        <p>En modo online tu identidad solo llega al servicio Yggdrasil que elegiste y al servidor donde jugás. Yggdrasil no otorga licencias ni reemplaza la cuenta oficial: los servidores premium siguen pidiendo su autenticación.</p>
                    </div>
                </div>

                <div class="Flow" aria-label="Flujo de la cuenta en modo online">
                    <span><IconKey stroke="2" /> Tu cuenta</span>
                    <IconArrowRight stroke="2" class="FlowArrow" />
                    <span><IconFingerprint stroke="2" /> Servicio Yggdrasil</span>
                    <IconArrowRight stroke="2" class="FlowArrow" />
                    <span><IconDeviceGamepad2 stroke="2" /> Servidor donde jugás</span>
                </div>
            </motion.div>

            <div class="Cards">
                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, x: 24 }"
                    :while-in-view="{ opacity: 1, x: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><IconKey stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Cuenta propia</b>
                        <small>Modo offline para jugar sin verificar tu identidad, o modo online para entrar con tu cuenta a servidores compatibles.</small>
                    </div>
                    <span class="Numero">01</span>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, x: 24 }"
                    :while-in-view="{ opacity: 1, x: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, delay: 0.08, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><IconServer stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Servidores externos</b>
                        <small>El launcher permite agregar direcciones Yggdrasil de terceros. Son servicios ajenos: revisá sus reglas antes de usarlos.</small>
                    </div>
                    <span class="Numero">02</span>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, x: 24 }"
                    :while-in-view="{ opacity: 1, x: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, delay: 0.16, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="CardIcon"><IconShirt stroke="2" /></span>
                    <div class="CardTxt">
                        <b>Skin y capa en el juego</b>
                        <small>Lo que subas a tu perfil viaja con vos al servidor: tu skin y tu capa se ven donde juegues.</small>
                    </div>
                    <span class="Numero">03</span>
                </motion.article>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Yggdrasil{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        align-items: start;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Head{
        @include cabecera;
        max-width: 100%;
        .Shot{
            width: 100%;
            margin: .45rem 0 0 0;
            img{
                display: block;
                width: 100%;
                height: auto;
                border-radius: .8rem;
                border: 1px solid #ffffff1c;
                background: #000;
                box-shadow: 0 34px 74px -34px #000;
            }
            figcaption{
                padding-top: .65rem;
                font-size: .72rem;
                color: #ffffff52;
            }
        }
        .Note{
            @include tarjeta;
            display: flex;
            align-items: flex-start;
            gap: .75rem;
            width: 100%;
            margin-top: .45rem;
            padding: 1rem;
            background: #070708;
            box-sizing: border-box;
            .NoteIcon{
                display: flex;
                justify-content: center;
                align-items: center;
                width: 2.15rem;
                height: 2.15rem;
                border-radius: .55rem;
                border: 1px solid #ffffff16;
                background: #ffffff08;
                flex-shrink: 0;
                svg{
                    width: 1.08rem;
                    height: 1.08rem;
                    opacity: .88;
                }
            }
            .NoteTxt{
                display: flex;
                flex-direction: column;
                gap: .3rem;
                b{
                    font-family: 'Lexend';
                    font-size: .84rem;
                    font-weight: 600;
                }
                p{
                    margin: 0;
                    font-size: .76rem;
                    line-height: 1.65;
                    color: #ffffff80;
                }
            }
        }
        .Flow{
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: .45rem .55rem;
            width: 100%;
            margin-top: .2rem;
            box-sizing: border-box;
            span{
                display: inline-flex;
                align-items: center;
                gap: .4rem;
                padding: .42rem .7rem;
                border: 1px solid #ffffff16;
                border-radius: 99rem;
                background: #ffffff06;
                font-size: .74rem;
                font-weight: 600;
                color: #ffffffb8;
                svg{
                    width: .98rem;
                    height: .98rem;
                    opacity: .8;
                }
            }
            .FlowArrow{
                width: .95rem;
                height: .95rem;
                color: #ffffff47;
                flex-shrink: 0;
            }
        }
    }
    .Cards{
        display: flex;
        flex-direction: column;
        gap: .7rem;
        padding-top: .2rem;
    }
    .Card{
        @include tarjeta;
        display: flex;
        align-items: flex-start;
        gap: .8rem;
        padding: 1.05rem;
        background: #ffffff04;
        transition: background 160ms, border-color 160ms, transform 160ms;
        &:hover{
            background: #ffffff08;
            border-color: #ffffff20;
            transform: translateX(3px);
        }
        .CardIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.3rem;
            height: 2.3rem;
            border-radius: .6rem;
            border: 1px solid #ffffff16;
            background: #ffffff08;
            flex-shrink: 0;
            svg{
                width: 1.12rem;
                height: 1.12rem;
                opacity: .88;
            }
        }
        .CardTxt{
            display: flex;
            flex-direction: column;
            gap: .3rem;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .92rem;
                font-weight: 600;
            }
            small{
                font-size: .78rem;
                line-height: 1.6;
                color: #ffffff78;
            }
        }
        .Numero{
            margin-left: auto;
            padding-top: .2rem;
            font-family: 'Lexend';
            font-size: .68rem;
            color: #ffffff33;
            flex-shrink: 0;
        }
    }
}
@include movil(1000px){
    .Yggdrasil{
        .Container{
            grid-template-columns: 1fr;
        }
        .Cards{
            padding-top: 0;
        }
    }
}
@include movil(600px){
    .Yggdrasil{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.8rem;
        }
        .Card{
            padding: .95rem;
        }
        .Head .Note{
            padding: .9rem;
        }
    }
}
</style>
