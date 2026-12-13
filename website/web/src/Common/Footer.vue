<script setup lang="ts">
import { onMounted } from 'vue';
import { IconBrandDiscord, IconBrandGithub, IconDownload } from '@tabler/icons-vue';
import { useVersion } from '@/Common/Composables/useVersion';
import { useAuth } from '@/Auth/Composables/useAuth';

const { version, load } = useVersion();
const { autenticado } = useAuth();

onMounted(() => load());
</script>

<template>
    <footer class="Footer">
        <div class="Content">
            <div class="Brand">
                <div class="BrandName">
                    <img src="../../assets/logo-step-white.png" alt="StepLauncher" loading="lazy" decoding="async">
                    <b>StepLauncher</b>
                </div>
                <p>Launcher moderno, rápido y open source para Minecraft: Java Edition. Hecho por NovaStepStudio.</p>
                <span v-if="version" class="BadgeMain">{{ version }}</span>
            </div>
            <div class="Columns">
                <div class="Column">
                    <b>Navegación</b>
                    <RouterLink to="/">Inicio</RouterLink>
                    <RouterLink to="/download">Descarga</RouterLink>
                    <RouterLink to="/docs">Docs</RouterLink>
                    <RouterLink to="/branding">Branding</RouterLink>
                    <RouterLink to="/faq">FAQ</RouterLink>
                    <RouterLink to="/about">Acerca De</RouterLink>
                </div>
                <div class="Column">
                    <b>Proyecto</b>
                    <a href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                        <IconBrandGithub stroke="2" />
                        Github
                    </a>
                    <a href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">
                        <IconDownload stroke="2" />
                        Releases
                    </a>
                    <a href="https://discord.gg/37dYy9apwE" target="_blank" rel="noopener">
                        <IconBrandDiscord stroke="2" />
                        Discord
                    </a>
                </div>
                <div class="Column">
                    <b>Cuenta</b>
                    <RouterLink v-if="autenticado" to="/dashboard">Mi panel</RouterLink>
                    <RouterLink v-else to="/auth">Entrar</RouterLink>
                </div>
                <div class="Column">
                    <b>Legal</b>
                    <RouterLink to="/privacy">Privacidad</RouterLink>
                    <RouterLink to="/terms">Términos</RouterLink>
                    <RouterLink to="/credits">Créditos</RouterLink>
                </div>
            </div>
        </div>
        <div class="Bottom">
            <span>© 2026 NovaStepStudio • GPL-3.0</span>
            <i></i>
            <span>Hecho con Wails + Vue</span>
            <i></i>
            <span>Windows · macOS · Linux</span>
        </div>
        <div class="Wordmark" aria-hidden="true">StepLauncher</div>
    </footer>
</template>

<style scoped lang="scss">
.Footer{
    position: relative;
    width: 100%;
    padding: 4rem 0 3.5rem 0;
    background: #000;
    border-top: 1px solid #ffffff12;
    overflow: clip;
    box-sizing: border-box;
    .Content{
        width: min(calc(100% - 4rem), 78rem);
        margin-inline: auto;
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 2fr);
        align-items: start;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Brand{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .85rem;
        max-width: 23rem;
        .BrandName{
            display: flex;
            align-items: center;
            gap: .6rem;
            img{
                width: 2.2rem;
                height: 2.2rem;
                object-fit: contain;
            }
            b{
                font-family: 'Lexend';
                font-size: 1.08rem;
                font-weight: 600;
                letter-spacing: -.02em;
            }
        }
        p{
            margin: 0;
            font-size: .82rem;
            line-height: 1.65;
            color: #ffffff73;
        }
        .BadgeMain{
            font-size: .65rem;
            font-weight: 700;
            padding: .28rem .65rem;
            border-radius: 99rem;
            background: #fff;
            color: #000;
            border: 1px solid #fff;
        }
    }
    .Columns{
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 1.5rem 2rem;
        .Column{
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: .5rem;
            min-width: 0;
            b{
                margin-bottom: .35rem;
                padding-bottom: .55rem;
                border-bottom: 1px solid #ffffff20;
                font-family: 'Lexend';
                font-size: .68rem;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: .12em;
                color: #ffffff8a;
            }
            a{
                display: inline-flex;
                align-items: center;
                gap: .4rem;
                font-size: .82rem;
                color: #ffffff9e;
                text-decoration: none;
                transition: color 150ms, transform 150ms;
                svg{
                    width: 1rem;
                    height: 1rem;
                    opacity: .75;
                }
                &:hover{
                    color: #fff;
                    transform: translateX(2px);
                }
            }
        }
    }
    .Wordmark{
        width: min(calc(100% - 2rem), 78rem);
        margin: 3.25rem auto 0 auto;
        padding: .12em 0 .18em 0;
        font-family: 'Lexend';
        font-size: clamp(3rem, 10.2vw, 8.25rem);
        font-weight: 700;
        line-height: 1;
        letter-spacing: -.055em;
        text-align: center;
        white-space: nowrap;
        color: #ffffff05;
        -webkit-text-stroke: 1px #ffffff14;
        user-select: none;
        pointer-events: none;
    }
    .Bottom{
        width: min(calc(100% - 4rem), 78rem);
        margin: 3rem auto 0 auto;
        padding-top: 1.35rem;
        border-top: 1px solid #ffffff0f;
        display: flex;
        justify-content: center;
        align-items: center;
        gap: .65rem;
        font-size: .72rem;
        color: #ffffff57;
        i{
            width: 3px;
            height: 3px;
            border-radius: 99rem;
            background: #ffffff47;
            flex-shrink: 0;
        }
    }
}
@media (max-width: 800px){
    .Footer{
        padding: 3rem 0 calc(2.75rem + env(safe-area-inset-bottom, 0px)) 0;
        .Content{
            width: calc(100% - 2rem);
            grid-template-columns: 1fr;
            gap: 2.2rem;
        }
        .Brand{
            align-items: center;
            text-align: center;
            max-width: 100%;
            p{
                max-width: 26rem;
            }
        }
        .Columns{
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 1.6rem 1rem;
            .Column{
                a{
                    // Área táctil amplia sin cambiar el visual.
                    padding: .35rem 0;
                }
            }
        }
        .Bottom{
            width: calc(100% - 2rem);
            margin-top: 2.2rem;
            flex-wrap: wrap;
            text-align: center;
            row-gap: .3rem;
        }
        .Wordmark{
            margin-top: 2.4rem;
            font-size: clamp(2.15rem, 12vw, 4rem);
        }
    }
}
</style>
