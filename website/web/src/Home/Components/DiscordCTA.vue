<script setup lang="ts">
import { IconBrandDiscord } from '@tabler/icons-vue';
import decoAmigos from '../../../assets/decorations/Friends.png';

// Servidor oficial de Discord de la comunidad.
const DISCORD_URL = 'https://discord.gg/37dYy9apwE';
</script>

<template>
    <div class="DiscordCTA" v-reveal>
        <div class="Panel sl-stagger">
            <img class="Amigos sl-float" :src="decoAmigos" alt="" aria-hidden="true" loading="lazy" decoding="async">
            <span class="Tag">
                <IconBrandDiscord stroke="2" />
                Comunidad
            </span>
            <h2>La comunidad está en Discord.</h2>
            <p>Novedades ni bien salen, ayuda en español y un lugar donde tus sugerencias llegan al equipo. El servidor oficial es gratis y está abierto.</p>
            <div class="Buttons">
                <a class="BtnPrimary" :href="DISCORD_URL" target="_blank" rel="noopener">
                    <IconBrandDiscord stroke="2" />
                    Entrar al servidor
                </a>
                <RouterLink class="Btn" to="/faq">
                    Preguntas frecuentes
                </RouterLink>
            </div>
            <small class="Meta">Servidor oficial · gratis · en español</small>
        </div>
    </div>
</template>

<style scoped lang="scss">
.DiscordCTA{
    position: relative;
    z-index: 2;
    width: 100%;
    display: flex;
    justify-content: center;
    padding: 4rem 5rem;
    .Panel{
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 1rem;
        width: 100%;
        max-width: 60rem;
        overflow: hidden;
        // Dúo de amigos en flujo sobre el título: al estar en el
        // flujo no puede tapar nada ni romperse en móvil.
        .Amigos{
            width: 10rem;
            max-width: 60vw;
            height: auto;
            mix-blend-mode: screen;
            opacity: .95;
            pointer-events: none;
            user-select: none;
        }
        .Tag{
            display: flex;
            align-items: center;
            gap: .4rem;
            font-size: .7rem;
            text-transform: uppercase;
            letter-spacing: .12em;
            padding: .25rem .65rem;
            border-radius: 99rem;
            border: 1px solid #ffffff25;
            background: #ffffff0d;
            opacity: .85;
            svg{
                width: .95rem;
                height: .95rem;
            }
        }
        h2{
            margin: 0;
            font-family: 'Lexend';
            font-size: 2rem;
            font-weight: 650;
            letter-spacing: -.02em;
        }
        p{
            margin: 0;
            max-width: 30rem;
            font-size: .9rem;
            line-height: 1.65;
            opacity: .65;
        }
        .Canales{
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: .5rem;
            span{
                display: flex;
                align-items: center;
                gap: .35rem;
                padding: .35rem .85rem;
                border-radius: 99rem;
                border: 1px solid #ffffff1c;
                background: #ffffff08;
                font-size: .75rem;
                font-weight: 600;
                opacity: .75;
                i{
                    font-style: normal;
                    font-weight: 800;
                    opacity: .5;
                }
            }
        }
        .Buttons{
            display: flex;
            gap: .6rem;
            margin-top: .3rem;
            a{
                display: flex;
                justify-content: center;
                align-items: center;
                gap: .45rem;
                padding: .7rem 1.6rem;
                border-radius: .55rem;
                font-size: .85rem;
                font-weight: 700;
                text-decoration: none;
                transition: filter 150ms, background 150ms, transform 150ms;
                svg{
                    width: 1.1rem;
                    height: 1.1rem;
                }
            }
            .BtnPrimary{
                background: #fff;
                color: #000;
                border: 1px solid #fff;
                &:hover{
                    filter: brightness(.85);
                    transform: translateY(-1px);
                }
            }
            .Btn{
                background: #ffffff10;
                color: #fff;
                border: 1px solid #ffffff25;
                &:hover{
                    background: #ffffff1c;
                    transform: translateY(-1px);
                }
            }
        }
        .Meta{
            font-size: .7rem;
            opacity: .4;
        }
    }
}
@media (max-width: 1000px){
    .DiscordCTA{
        padding: 3rem 1.5rem;
        .Panel{
            padding: 2.5rem 1.5rem;
            .Amigos{
                width: 8rem;
            }
            h2{
                font-size: 1.6rem;
            }
            .Buttons{
                flex-direction: column;
                width: 100%;
                max-width: 22rem;
                a{
                    width: 100%;
                }
            }
        }
    }
}
</style>
