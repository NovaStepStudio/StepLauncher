// Kit oficial de marca: banner e iconos con descarga directa.
// Los archivos viven en `web/public/branding/` (se sirven tal cual en /branding/*)
// y son copia de la carpeta `branding/` de la raíz del monorepo.
<script setup lang="ts">
import { IconApps, IconArrowUpRight, IconBrandBehance, IconDownload, IconPalette, IconPhoto } from '@tabler/icons-vue';
import { motion } from 'motion-v';
import avatarDisenador from '../../assets/Reeduros_avatar.webp';

interface Pieza {
    archivo: string;
    nombre: string;
    detalle: string;
    peso: string;
}

const base = '/branding/';

const behancePortafolio = 'https://www.behance.net/gallery/242802323/Experience-My-Portfolio-D';
const behancePerfil = 'https://www.behance.net/reedurosxd';

const banners: Pieza[] = [
    {
        archivo: 'banner-002.png',
        nombre: 'Banner oficial',
        detalle: 'El banner actual de StepLauncher: portada de la web, imagen OpenGraph y cabecera de los READMEs.',
        peso: '≈ 1,3 MB',
    },
    {
        archivo: 'banner-001.png',
        nombre: 'Banner alternativo',
        detalle: 'Primera variante del banner oficial, con la misma identidad.',
        peso: '≈ 1,2 MB',
    },
    {
        archivo: 'banner-003-rectangle.png',
        nombre: 'Banner rectangular',
        detalle: 'Formato rectangular pensado para el repo: ideal como cabecera de READMEs.',
        peso: '≈ 334 KB',
    },
];

const iconos: Pieza[] = [
    {
        archivo: 'appicon-neon.png',
        nombre: 'Icono neón',
        detalle: 'El icono principal: lo usan la app, la web y los builds.',
        peso: '≈ 868 KB',
    },
    {
        archivo: 'appicon-normal.png',
        nombre: 'Icono normal',
        detalle: 'Variante estándar del icono para fondos claros.',
        peso: '≈ 930 KB',
    },
    {
        archivo: 'appicon-black.png',
        nombre: 'Icono negro',
        detalle: 'Variante negra: la usa el launcher en la bandeja del sistema.',
        peso: '≈ 32 KB',
    },
    {
        archivo: 'appicon-white.png',
        nombre: 'Icono blanco',
        detalle: 'Variante blanca para fondos oscuros.',
        peso: '≈ 444 KB',
    },
    {
        archivo: 'appicon-nobg-white.png',
        nombre: 'Icono blanco sin fondo',
        detalle: 'La usan la cabecera y el pie de esta web.',
        peso: '≈ 9 KB',
    },
    {
        archivo: 'appicon-tray.png',
        nombre: 'Icono de bandeja',
        detalle: 'Variante para la bandeja del sistema.',
        peso: '≈ 910 KB',
    },
];

const miniaturasHero = [
    { archivo: 'appicon-neon.png', nombre: 'Neón' },
    { archivo: 'appicon-nobg-white.png', nombre: 'Sin fondo' },
    { archivo: 'appicon-black.png', nombre: 'Negro' },
];

// Baja suave al kit sin tocar la URL (nada de #hash).
function irAlKit() {
    document.getElementById('kit')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
</script>

<template>
    <div class="Branding">
        <section class="BrandingHero">
            <div class="Container">
                <motion.div
                    class="Copy"
                    :initial="{ opacity: 0, y: 26 }"
                    :animate="{ opacity: 1, y: 0 }"
                    :transition="{ duration: 0.65, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="Tag">
                        <IconPalette stroke="2" />
                        Kit oficial de marca
                    </span>
                    <h1>La marca de StepLauncher, lista para descargar.</h1>
                    <p>
                        El banner y todos los iconos en alta resolución, con descarga directa: portadas, READMEs,
                        y cada variante que usa la app y esta web.
                    </p>
                    <div class="Buttons">
                        <button class="BtnPrimary" type="button" @click="irAlKit">
                            <IconDownload stroke="2" />
                            Ver el kit
                        </button>
                        <a class="Btn" :href="behancePortafolio" target="_blank" rel="noopener">
                            <IconBrandBehance stroke="2" />
                            Portafolio del diseño
                            <IconArrowUpRight stroke="2" />
                        </a>
                    </div>
                    <div class="Stats">
                        <div class="Stat">
                            <b>9</b>
                            <small>archivos PNG</small>
                        </div>
                        <div class="Stat">
                            <b>3</b>
                            <small>banners</small>
                        </div>
                        <div class="Stat">
                            <b>6</b>
                            <small>variantes de icono</small>
                        </div>
                        <div class="Stat">
                            <b>Reeduroz</b>
                            <small>diseñador del kit</small>
                        </div>
                    </div>
                </motion.div>

                <motion.div
                    class="Showcase"
                    :initial="{ opacity: 0, y: 32 }"
                    :animate="{ opacity: 1, y: 0 }"
                    :transition="{ duration: 0.7, delay: 0.12, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <figure class="MainBanner">
                        <img src="/branding/banner-002.png" alt="Banner oficial de StepLauncher" loading="eager" decoding="async" fetchpriority="high">
                        <figcaption>
                            <span>Portada oficial</span>
                            <b>banner-002.png</b>
                        </figcaption>
                    </figure>
                    <div class="MiniIcons">
                        <figure v-for="mini in miniaturasHero" :key="mini.archivo" class="MiniIcon">
                            <img :src="`${base}${mini.archivo}`" :alt="`Icono ${mini.nombre} de StepLauncher`" loading="lazy" decoding="async">
                            <figcaption>{{ mini.nombre }}</figcaption>
                        </figure>
                    </div>
                </motion.div>
            </div>
        </section>

        <section class="Kit" id="kit">
            <div class="Container">
                <motion.div
                    class="Head"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <span class="Tag">
                        <IconPalette stroke="2" />
                        Kit oficial
                    </span>
                    <h2>Todo el set, listo para descargar.</h2>
                    <p>Tocá descargar en la pieza que necesites: el archivo baja con su nombre original.</p>
                </motion.div>

                <motion.article
                    class="Designer"
                    :initial="{ opacity: 0, y: 24 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <img :src="avatarDisenador" alt="Reeduros" loading="lazy" decoding="async">
                    <div class="Who">
                        <small>Diseñador del branding</small>
                        <b>♦ シ 𝑅𝑒𝑒𝑑𝑢𝑟𝑜𝑠</b>
                        <p>Autor del banner y todos los iconos de este kit.</p>
                    </div>
                    <div class="DesignerLinks">
                        <a :href="behancePortafolio" target="_blank" rel="noopener">
                            <IconBrandBehance stroke="2" />
                            Portafolio
                            <IconArrowUpRight stroke="2" />
                        </a>
                        <a :href="behancePerfil" target="_blank" rel="noopener">
                            Perfil de Behance
                            <IconArrowUpRight stroke="2" />
                        </a>
                    </div>
                </motion.article>

                <div class="SubHead">
                    <span class="Tag">
                        <IconPhoto stroke="2" />
                        Banners
                    </span>
                    <span class="SubCount">3 archivos</span>
                </div>

                <motion.article
                    v-if="banners[0]"
                    class="BannerDestacado"
                    :initial="{ opacity: 0, y: 26 }"
                    :while-in-view="{ opacity: 1, y: 0 }"
                    :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                    :transition="{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }"
                >
                    <img :src="`${base}${banners[0].archivo}`" :alt="banners[0].nombre" loading="lazy" decoding="async">
                    <div class="BannerFoot">
                        <div class="BannerTxt">
                            <b>{{ banners[0].nombre }} <span class="Current">Actual</span></b>
                            <small>{{ banners[0].archivo }} · {{ banners[0].peso }}</small>
                            <p>{{ banners[0].detalle }}</p>
                        </div>
                        <a class="DownloadBtn primary" :href="`${base}${banners[0].archivo}`" :download="banners[0].archivo">
                            <IconDownload stroke="2" />
                            Descargar
                        </a>
                    </div>
                </motion.article>

                <div class="BannerGrid">
                    <motion.article
                        v-for="(item, i) in banners.slice(1)"
                        :key="item.archivo"
                        class="BannerCard"
                        :initial="{ opacity: 0, y: 24 }"
                        :while-in-view="{ opacity: 1, y: 0 }"
                        :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                        :transition="{ duration: 0.55, delay: i * 0.07, ease: [0.22, 0.61, 0.36, 1] }"
                    >
                        <img :src="`${base}${item.archivo}`" :alt="item.nombre" loading="lazy" decoding="async">
                        <div class="BannerFoot">
                            <div class="BannerTxt">
                                <b>{{ item.nombre }}</b>
                                <small>{{ item.archivo }} · {{ item.peso }}</small>
                                <p>{{ item.detalle }}</p>
                            </div>
                            <a class="DownloadBtn" :href="`${base}${item.archivo}`" :download="item.archivo">
                                <IconDownload stroke="2" />
                                Descargar
                            </a>
                        </div>
                    </motion.article>
                </div>

                <div class="SubHead">
                    <span class="Tag">
                        <IconApps stroke="2" />
                        Iconos
                    </span>
                    <span class="SubCount">6 variantes</span>
                </div>

                <div class="IconGrid">
                    <motion.article
                        v-for="(item, i) in iconos"
                        :key="item.archivo"
                        class="IconCard"
                        :initial="{ opacity: 0, y: 22 }"
                        :while-in-view="{ opacity: 1, y: 0 }"
                        :in-view-options="{ once: true, margin: '0px 0px -8% 0px' }"
                        :transition="{ duration: 0.5, delay: (i % 3) * 0.06, ease: [0.22, 0.61, 0.36, 1] }"
                    >
                        <div class="Preview">
                            <img :src="`${base}${item.archivo}`" :alt="item.nombre" loading="lazy" decoding="async">
                        </div>
                        <div class="IconTxt">
                            <b>{{ item.nombre }}</b>
                            <small>{{ item.archivo }} · {{ item.peso }}</small>
                            <p>{{ item.detalle }}</p>
                        </div>
                        <a class="DownloadBtn" :href="`${base}${item.archivo}`" :download="item.archivo">
                            <IconDownload stroke="2" />
                            Descargar
                        </a>
                    </motion.article>
                </div>
            </div>
        </section>
    </div>
</template>

<style scoped lang="scss">
@use '../Home/Styles/Home' as *;

.Branding{
    display: flex;
    flex-direction: column;
    background: #000;
    overflow-x: clip;
}

.BrandingHero{
    position: relative;
    padding: 10rem 0 4.5rem 0;
    overflow: clip;
    background: #000;
    .Container{
        @include contenedor;
        display: grid;
        grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr);
        align-items: center;
        gap: clamp(2rem, 5vw, 4.5rem);
    }
    .Copy{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 1.1rem;
        max-width: 37rem;
        .Tag{
            @include etiqueta;
        }
        h1{
            margin: 0;
            font-family: 'Lexend';
            font-size: clamp(2.35rem, 4.8vw, 4rem);
            font-weight: 700;
            line-height: 1.02;
            letter-spacing: -.04em;
            text-wrap: balance;
        }
        p{
            @include texto;
            max-width: 32rem;
        }
        .Buttons{
            display: flex;
            flex-wrap: wrap;
            gap: .55rem;
            margin-top: .25rem;
            a,
            button{
                display: inline-flex;
                justify-content: center;
                align-items: center;
                gap: .45rem;
                padding: .74rem 1.3rem;
                border-radius: 99rem;
                border: 1px solid transparent;
                font-family: inherit;
                font-size: .85rem;
                font-weight: 600;
                text-decoration: none;
                cursor: pointer;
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
        .Stats{
            display: flex;
            flex-wrap: wrap;
            gap: 1.1rem 1.8rem;
            margin-top: .5rem;
            padding-top: 1.15rem;
            border-top: 1px solid #ffffff12;
            .Stat{
                display: flex;
                flex-direction: column;
                gap: .2rem;
                b{
                    font-family: 'Lexend';
                    font-size: 1.02rem;
                    font-weight: 600;
                    line-height: 1;
                }
                small{
                    font-size: .66rem;
                    color: #ffffff5e;
                }
            }
        }
    }
    .Showcase{
        min-width: 0;
    }
    .MainBanner{
        margin: 0;
        img{
            display: block;
            width: 100%;
            height: auto;
            border-radius: .85rem;
            border: 1px solid #ffffff1c;
            background: #000;
            box-shadow: 0 42px 90px -38px #000;
        }
        figcaption{
            display: flex;
            flex-wrap: wrap;
            align-items: baseline;
            gap: .35rem .8rem;
            padding-top: .7rem;
            span{
                font-size: .72rem;
                color: #ffffff52;
            }
            b{
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: .74rem;
                font-weight: 500;
                color: #ffffffa8;
            }
        }
    }
    .MiniIcons{
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: .6rem;
        margin-top: .85rem;
    }
    .MiniIcon{
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: .45rem;
        margin: 0;
        padding: .85rem .6rem .7rem .6rem;
        border: 1px solid #ffffff12;
        border-radius: .75rem;
        background: #ffffff04;
        img{
            width: 3rem;
            height: 3rem;
            object-fit: contain;
        }
        figcaption{
            font-size: .68rem;
            color: #ffffff66;
        }
    }
}

.Kit{
    @include seccion;
    padding-top: 1.5rem;
    scroll-margin-top: 6rem;
    background: #000;
    border-top: 1px solid #ffffff08;
    .Container{
        @include contenedor;
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
    }
    .Head{
        @include cabecera;
        max-width: 44rem;
    }
    .Designer{
        @include tarjeta;
        display: flex;
        align-items: center;
        gap: 1.1rem;
        padding: 1.05rem 1.15rem;
        background: #070708;
        > img{
            width: 4.4rem;
            height: 4.4rem;
            border-radius: 99rem;
            object-fit: cover;
            border: 1px solid #ffffff2b;
            flex-shrink: 0;
        }
        .Who{
            display: flex;
            flex-direction: column;
            gap: .18rem;
            min-width: 0;
            small{
                font-family: 'Lexend';
                font-size: .62rem;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: .12em;
                color: #ffffff52;
            }
            b{
                font-family: 'Lexend';
                font-size: 1rem;
                font-weight: 600;
            }
            p{
                margin: 0;
                font-size: .78rem;
                color: #ffffff73;
            }
        }
        .DesignerLinks{
            display: flex;
            flex-wrap: wrap;
            gap: .5rem;
            margin-left: auto;
            a{
                display: inline-flex;
                align-items: center;
                gap: .4rem;
                padding: .58rem 1rem;
                border-radius: 99rem;
                border: 1px solid #ffffff1f;
                background: #ffffff07;
                color: #ffffffb8;
                font-size: .76rem;
                font-weight: 600;
                text-decoration: none;
                transition: background 150ms, border-color 150ms, color 150ms;
                svg{
                    width: .98rem;
                    height: .98rem;
                    opacity: .8;
                }
                &:hover{
                    background: #ffffff10;
                    border-color: #ffffff2e;
                    color: #fff;
                }
            }
        }
    }
    .SubHead{
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-top: .6rem;
        .Tag{
            @include etiqueta;
        }
        .SubCount{
            font-size: .7rem;
            color: #ffffff4f;
        }
    }
    .BannerDestacado,
    .BannerCard{
        @include tarjeta;
        background: #070708;
        overflow: hidden;
        transition: border-color 160ms, transform 160ms;
        &:hover{
            border-color: #ffffff22;
            transform: translateY(-2px);
        }
        > img{
            display: block;
            width: 100%;
            height: auto;
            background: #000;
        }
        .BannerFoot{
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 1rem 1.4rem;
            padding: 1rem 1.1rem 1.1rem 1.1rem;
        }
        .BannerTxt{
            display: flex;
            flex-direction: column;
            gap: .22rem;
            min-width: 0;
            b{
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: .5rem;
                font-family: 'Lexend';
                font-size: .95rem;
                font-weight: 600;
                .Current{
                    padding: .16rem .5rem;
                    border-radius: 99rem;
                    background: #fff;
                    color: #000;
                    font-size: .58rem;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: .07em;
                }
            }
            small{
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: .68rem;
                color: #ffffff52;
                overflow-wrap: anywhere;
            }
            p{
                margin: .2rem 0 0 0;
                max-width: 34rem;
                font-size: .78rem;
                line-height: 1.6;
                color: #ffffff78;
            }
        }
    }
    .BannerGrid{
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: .85rem;
        // Todas las previews miden lo mismo (16:9) sin recortar: el banner
        // rectangular se centra con aire negro y las tarjetas quedan parejas.
        .BannerCard{
            display: flex;
            flex-direction: column;
            height: 100%;
            > img{
                aspect-ratio: 16 / 9;
                object-fit: contain;
                object-position: center;
            }
            .BannerFoot{
                flex: 1;
                flex-direction: column;
                align-items: stretch;
                .DownloadBtn{
                    margin-top: auto;
                    justify-content: center;
                }
            }
        }
    }
    .IconGrid{
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: .85rem;
    }
    .IconCard{
        @include tarjeta;
        display: flex;
        flex-direction: column;
        gap: .8rem;
        padding: .9rem;
        background: #ffffff04;
        transition: background 160ms, border-color 160ms, transform 160ms;
        &:hover{
            background: #ffffff07;
            border-color: #ffffff20;
            transform: translateY(-2px);
        }
        .Preview{
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 1.15rem;
            border: 1px solid #ffffff10;
            border-radius: .65rem;
            background: #0d0d10;
            img{
                width: 5.2rem;
                height: 5.2rem;
                object-fit: contain;
            }
        }
        .IconTxt{
            display: flex;
            flex-direction: column;
            gap: .22rem;
            b{
                font-family: 'Lexend';
                font-size: .9rem;
                font-weight: 600;
            }
            small{
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: .66rem;
                color: #ffffff52;
                overflow-wrap: anywhere;
            }
            p{
                margin: .15rem 0 0 0;
                font-size: .76rem;
                line-height: 1.6;
                color: #ffffff78;
            }
        }
        .DownloadBtn{
            margin-top: auto;
            justify-content: center;
        }
    }
    .DownloadBtn{
        display: inline-flex;
        align-items: center;
        gap: .45rem;
        padding: .62rem 1.15rem;
        border-radius: 99rem;
        border: 1px solid #ffffff22;
        background: #ffffff08;
        color: #fff;
        font-size: .8rem;
        font-weight: 600;
        text-decoration: none;
        flex-shrink: 0;
        transition: background 150ms, border-color 150ms, transform 150ms;
        svg{
            width: 1rem;
            height: 1rem;
        }
        &:hover{
            background: #ffffff12;
            border-color: #ffffff30;
            transform: translateY(-1px);
        }
        &.primary{
            background: #fff;
            color: #000;
            border-color: #fff;
            &:hover{
                background: #e6e6e6;
            }
        }
    }
}
@include movil(1000px){
    .BrandingHero{
        padding-top: 8.5rem;
        .Container{
            grid-template-columns: 1fr;
        }
        .Copy{
            max-width: 40rem;
        }
        .Showcase{
            width: 100%;
            max-width: 42rem;
        }
    }
    .Kit{
        .IconGrid{
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .Designer{
            flex-wrap: wrap;
            .DesignerLinks{
                margin-left: 0;
                width: 100%;
            }
        }
    }
}
@include movil(600px){
    .BrandingHero{
        padding: 7.5rem 0 3.5rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 2rem;
        }
        .Copy{
            h1{
                font-size: clamp(2rem, 10vw, 2.8rem);
            }
            .Buttons{
                flex-direction: column;
                align-items: stretch;
                width: 100%;
                a,
                button{
                    width: 100%;
                }
            }
            .Stats{
                gap: .9rem 1.3rem;
            }
        }
        .MiniIcon img{
            width: 2.4rem;
            height: 2.4rem;
        }
    }
    .Kit{
        padding: 3rem 0;
        .Container{
            width: calc(100% - 2rem);
            gap: 1.2rem;
        }
        .Designer{
            flex-direction: column;
            align-items: flex-start;
            > img{
                width: 3.6rem;
                height: 3.6rem;
            }
            .DesignerLinks{
                a{
                    flex: 1 1 auto;
                    justify-content: center;
                }
            }
        }
        .BannerDestacado .BannerFoot,
        .BannerCard .BannerFoot{
            flex-direction: column;
            align-items: stretch;
        }
        .BannerGrid,
        .IconGrid{
            grid-template-columns: 1fr;
        }
        .DownloadBtn{
            justify-content: center;
        }
    }
}
</style>
