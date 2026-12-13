<script setup lang="ts">
import { IconAlertCircle, IconBrandApple, IconBrandWindows, IconBrowser, IconCpu, IconDeviceFloppy, IconMemory, IconShieldCheck, IconTerminal2 } from '@tabler/icons-vue';
import { motion } from 'motion-v';
</script>

<template>
    <section class="Requirements">
        <div class="Container">
            <motion.div
                class="Head"
                :initial="{ opacity: 0, y: 24 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <span class="Tag">
                    <IconShieldCheck stroke="2" />
                    Requisitos
                </span>
                <h2>Lo que necesita tu sistema.</h2>
                <p>StepLauncher es una app de escritorio que usa el WebView del sistema. En Windows y macOS viene listo; en Linux necesitás las librerías de WebKitGTK 6.0 y GTK 4.</p>
            </motion.div>

            <motion.div
                class="General"
                :initial="{ opacity: 0, y: 22 }"
                :while-in-view="{ opacity: 1, y: 0 }"
                :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
            >
                <div class="GeneralItem">
                    <span class="GeneralIcon"><IconMemory stroke="2" /></span>
                    <div>
                        <b>1–1,5 GB de RAM</b>
                        <small>Para que la app y el juego respiren cómodos.</small>
                    </div>
                </div>
                <div class="GeneralItem">
                    <span class="GeneralIcon"><IconDeviceFloppy stroke="2" /></span>
                    <div>
                        <b>~20 MB de espacio</b>
                        <small>Escritorio según la versión · APK móvil ≈ 57 MB.</small>
                    </div>
                </div>
                <div class="GeneralItem">
                    <span class="GeneralIcon"><IconCpu stroke="2" /></span>
                    <div>
                        <b>Arquitectura 64 bits</b>
                        <small>Windows, Linux, macOS y Android compatibles.</small>
                    </div>
                </div>
                <div class="GeneralItem">
                    <span class="GeneralIcon"><IconBrowser stroke="2" /></span>
                    <div>
                        <b>WebView del sistema</b>
                        <small>Edge WebView2 · WebKitGTK 6.0 + GTK 4 · WKWebView.</small>
                    </div>
                </div>
            </motion.div>

            <div class="Cards">
                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <div class="CardHead">
                        <span class="CardIcon"><IconBrandWindows stroke="2" /></span>
                        <div class="CardTitle">
                            <b>Windows</b>
                            <small>10 / 11 · 64 bits</small>
                        </div>
                    </div>
                    <ul>
                        <li>Windows 10 o 11 de 64 bits.</li>
                        <li>Microsoft Edge WebView2 Runtime. Viene en Windows 11 y en la mayoría de las instalaciones de Windows 10; si falta, el launcher te avisa al abrir.</li>
                    </ul>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, delay: 0.07, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <div class="CardHead">
                        <span class="CardIcon"><IconTerminal2 stroke="2" /></span>
                        <div class="CardTitle">
                            <b>Linux</b>
                            <small>64 bits · glibc reciente</small>
                        </div>
                    </div>
                    <ul>
                        <li>Librerías de WebView: <b>WebKitGTK 6.0 (webkitgtk-6.0)</b> y <b>GTK 4 (gtk4)</b>. Sin ellas la app puede no abrir.</li>
                        <li>Java no hace falta instalarlo a mano: el launcher detecta el adecuado para cada instancia.</li>
                    </ul>
                    <p class="Hint">
                        <IconAlertCircle stroke="2" />
                        <span>Si no abre, instalá los paquetes de tu distro. En Arch: <code>sudo pacman -S webkitgtk-6.0 gtk4</code>. En Debian/Ubuntu suelen ser <code>libwebkitgtk-6.0-*</code> y <code>libgtk-4-*</code>.</span>
                    </p>
                </motion.article>

                <motion.article
                    class="Card"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.5, delay: 0.14, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <div class="CardHead">
                        <span class="CardIcon"><IconBrandApple stroke="2" /></span>
                        <div class="CardTitle">
                            <b>macOS</b>
                            <small>11 Big Sur o superior</small>
                        </div>
                    </div>
                    <ul>
                        <li>macOS 11 (Big Sur) o superior.</li>
                        <li>WebKit (WKWebView) integrado: no requiere instalación adicional.</li>
                        <li>Si macOS pide permiso la primera vez, permitila desde Ajustes del sistema.</li>
                    </ul>
                </motion.article>
            </div>
        </div>
    </section>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Requirements{
    @include seccion;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 1.8rem;
    }
    .Head{
        @include cabecera;
        max-width: 44rem;
    }
    .General{
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: .7rem;
    }
    .GeneralItem{
        @include tarjeta;
        display: flex;
        align-items: flex-start;
        gap: .65rem;
        padding: .85rem .9rem;
        background: #ffffff05;
        .GeneralIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.05rem;
            height: 2.05rem;
            border-radius: .55rem;
            border: 1px solid #ffffff16;
            background: #ffffff08;
            flex-shrink: 0;
            svg{
                width: 1.05rem;
                height: 1.05rem;
                opacity: .88;
            }
        }
        div{
            display: flex;
            flex-direction: column;
            gap: .15rem;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .82rem;
                font-weight: 600;
            }
            small{
                font-size: .7rem;
                line-height: 1.5;
                color: #ffffff66;
            }
        }
    }
    .Cards{
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: .85rem;
    }
    .Card{
        @include tarjeta;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: .9rem;
        padding: 1.1rem;
        background: #ffffff04;
        transition: background 160ms, border-color 160ms, transform 160ms;
        &:hover{
            background: #ffffff07;
            border-color: #ffffff20;
            transform: translateY(-2px);
        }
        .CardHead{
            display: flex;
            align-items: center;
            gap: .7rem;
            padding-bottom: .9rem;
            border-bottom: 1px solid #ffffff10;
            .CardIcon{
                display: flex;
                justify-content: center;
                align-items: center;
                width: 2.35rem;
                height: 2.35rem;
                border-radius: .6rem;
                border: 1px solid #ffffff16;
                background: #ffffff08;
                flex-shrink: 0;
                svg{
                    width: 1.15rem;
                    height: 1.15rem;
                    opacity: .88;
                }
            }
            .CardTitle{
                display: flex;
                flex-direction: column;
                gap: .12rem;
                b{
                    font-family: 'Lexend';
                    font-size: .98rem;
                    font-weight: 600;
                }
                small{
                    font-size: .7rem;
                    color: #ffffff5e;
                }
            }
        }
        ul{
            display: flex;
            flex-direction: column;
            gap: .5rem;
            margin: 0;
            padding-left: 1.05rem;
            li{
                font-size: .8rem;
                line-height: 1.6;
                color: #ffffff9e;
                b{
                    color: #fff;
                    font-weight: 600;
                }
            }
        }
        .Hint{
            display: flex;
            align-items: flex-start;
            gap: .5rem;
            margin: auto 0 0 0;
            padding: .75rem .8rem;
            border: 1px solid #ffffff14;
            border-radius: .65rem;
            background: #ffffff05;
            font-size: .72rem;
            line-height: 1.6;
            color: #ffffff8c;
            svg{
                width: 1rem;
                height: 1rem;
                margin-top: .18rem;
                flex-shrink: 0;
                opacity: .75;
            }
            code{
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: .68rem;
                color: #ffffffc4;
                overflow-wrap: anywhere;
            }
        }
    }
}
@include movil(1000px){
    .Requirements{
        .General{
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .Cards{
            grid-template-columns: 1fr;
            max-width: 38rem;
        }
    }
}
@include movil(600px){
    .Requirements{
        padding: 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.5rem;
        }
        .General{
            grid-template-columns: 1fr;
        }
        .Card{
            padding: .95rem;
        }
    }
}
</style>
