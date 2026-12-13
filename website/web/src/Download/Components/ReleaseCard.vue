<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
    IconAlertTriangle,
    IconArrowUpRight,
    IconBrandAndroid,
    IconBrandApple,
    IconBrandWindows,
    IconCalendar,
    IconDownload,
    IconFile,
    IconTerminal2,
} from '@tabler/icons-vue';
import { assetsByPlatform, formatDate, formatSize, archOf, kindOf, type GithubRelease, type PlatformKey } from '@/Common/Composables/useReleases';

const props = defineProps<{
    release: GithubRelease;
    badge: string;
}>();

const groups = computed(() => assetsByPlatform(props.release));

const platforms = [
    { key: 'windows', label: 'Windows', icon: IconBrandWindows },
    { key: 'macos', label: 'macOS', icon: IconBrandApple },
    { key: 'linux', label: 'Linux', icon: IconTerminal2 },
    { key: 'android', label: 'Android', icon: IconBrandAndroid },
    { key: 'other', label: 'Otros', icon: IconFile },
] as const;

const active = ref<PlatformKey>('windows');

function detectarSistema(): PlatformKey {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('android')) return 'android';
    if (ua.includes('win')) return 'windows';
    if (ua.includes('mac')) return 'macos';
    if (ua.includes('linux')) return 'linux';
    return 'windows';
}

function elegirTabInicial() {
    const g = groups.value;
    const sistema = detectarSistema();
    if (g[sistema].length > 0) {
        active.value = sistema;
        return;
    }
    const primero = (Object.keys(g) as PlatformKey[]).find((k) => g[k].length > 0);
    if (primero) active.value = primero;
}

watch(groups, () => elegirTabInicial(), { immediate: true });

const totalArchivos = computed(() =>
    (Object.keys(groups.value) as PlatformKey[]).reduce((acc, k) => acc + groups.value[k].length, 0),
);

const informacionFormato = new Intl.NumberFormat('es-AR');

const sinArchivosTxt = computed(() =>
    active.value === 'android'
        ? 'Todavía no hay un APK publicado. La versión móvil está en desarrollo: el instalador Android llegará a GitHub con la 2.7 y puede traer errores.'
        : 'Sin archivos para este sistema en este release.',
);
</script>

<template>
    <div class="ReleaseCard">
        <div class="ReleaseHead">
            <div class="ReleaseTitle">
                <span class="BadgeMain">{{ badge }}</span>
                <b>{{ release.tag }}</b>
            </div>
            <div class="ReleaseMeta">
                <span v-if="release.name && release.name !== release.tag">{{ release.name }}</span>
                <span><IconCalendar stroke="2" /> {{ formatDate(release.publishedAt) }}</span>
                <span class="Count">{{ totalArchivos }} archivos</span>
            </div>
        </div>

        <div class="Body">
            <div class="Tabs" role="tablist" aria-label="Plataformas del release">
                <button
                    v-for="p in platforms"
                    :key="p.key"
                    role="tab"
                    class="Tab"
                    :class="{ active: active === p.key, empty: groups[p.key].length === 0 }"
                    :aria-selected="active === p.key"
                    @click="active = p.key"
                >
                    <span class="TabIcon"><component :is="p.icon" stroke="2" /></span>
                    <span class="TabLabel">{{ p.label }}</span>
                    <i>{{ groups[p.key].length }}</i>
                </button>
            </div>

            <div class="Panel" role="tabpanel">
                <div v-if="groups[active].length > 0" class="Assets">
                    <a
                        v-for="a in groups[active]"
                        :key="a.url"
                        class="Asset"
                        :href="a.url"
                        target="_blank"
                        rel="noopener"
                    >
                        <span class="AssetIcon"><IconDownload stroke="2" /></span>
                        <span class="AssetTxt">
                            <b>{{ a.name }}</b>
                            <small>
                                <i v-if="archOf(a.name)" class="MiniBadge">{{ archOf(a.name) }}</i>
                                <i v-if="kindOf(a.name)" class="MiniBadge">{{ kindOf(a.name) }}</i>
                                <span>{{ formatSize(a.size) }} · {{ informacionFormato.format(a.downloads) }} descargas</span>
                            </small>
                        </span>
                        <IconArrowUpRight class="AssetArrow" stroke="2" />
                    </a>
                </div>
                <div v-else class="Empty">
                    <IconAlertTriangle v-if="active === 'android'" stroke="2" />
                    <p>{{ sinArchivosTxt }}</p>
                </div>

                <a class="AllReleases" :href="release.url" target="_blank" rel="noopener">
                    Ver este release en GitHub
                    <IconArrowUpRight stroke="2" />
                </a>
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.ReleaseCard{
    @include tarjeta;
    width: 100%;
    background: #070708;
    overflow: hidden;
    .ReleaseHead{
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: .7rem 1.2rem;
        padding: 1.05rem 1.15rem;
        border-bottom: 1px solid #ffffff10;
        .ReleaseTitle{
            display: flex;
            align-items: center;
            gap: .6rem;
            min-width: 0;
            .BadgeMain{
                padding: .28rem .65rem;
                border-radius: 99rem;
                background: #fff;
                color: #000;
                border: 1px solid #fff;
                font-size: .64rem;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: .08em;
                flex-shrink: 0;
            }
            b{
                font-family: 'Lexend';
                font-size: 1.25rem;
                font-weight: 700;
                letter-spacing: -.02em;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
        }
        .ReleaseMeta{
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: .45rem .9rem;
            font-size: .72rem;
            color: #ffffff66;
            span{
                display: inline-flex;
                align-items: center;
                gap: .35rem;
                svg{
                    width: .95rem;
                    height: .95rem;
                    opacity: .7;
                }
            }
            .Count{
                padding: .18rem .55rem;
                border-radius: 99rem;
                border: 1px solid #ffffff1c;
                background: #ffffff07;
                color: #ffffff8c;
            }
        }
    }
    .Body{
        display: grid;
        grid-template-columns: 15rem minmax(0, 1fr);
        min-height: 15rem;
    }
    .Tabs{
        display: flex;
        flex-direction: column;
        gap: .35rem;
        padding: 1rem;
        border-right: 1px solid #ffffff10;
        background: #ffffff03;
    }
    .Tab{
        display: flex;
        align-items: center;
        gap: .6rem;
        width: 100%;
        padding: .65rem .7rem;
        border: 1px solid transparent;
        border-radius: .7rem;
        background: transparent;
        color: #ffffffa8;
        font-family: inherit;
        font-size: .82rem;
        font-weight: 600;
        text-align: left;
        cursor: pointer;
        transition: background 150ms, border-color 150ms, color 150ms;
        .TabIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 1.85rem;
            height: 1.85rem;
            border-radius: .5rem;
            border: 1px solid #ffffff14;
            background: #ffffff07;
            flex-shrink: 0;
            svg{
                width: 1rem;
                height: 1rem;
                opacity: .85;
            }
        }
        .TabLabel{
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        i{
            margin-left: auto;
            display: flex;
            justify-content: center;
            align-items: center;
            min-width: 1.45rem;
            height: 1.45rem;
            padding: 0 .35rem;
            border-radius: 99rem;
            border: 1px solid #ffffff1e;
            background: #ffffff08;
            font-style: normal;
            font-size: .64rem;
            font-weight: 700;
            color: #ffffff8c;
            flex-shrink: 0;
        }
        &:hover:not(.active){
            background: #ffffff07;
            color: #fff;
        }
        &.active{
            background: #fff;
            border-color: #fff;
            color: #000;
            .TabIcon{
                border-color: #0000001f;
                background: #0000000d;
            }
            i{
                border-color: #00000024;
                background: #00000012;
                color: #000;
            }
        }
        &.empty:not(.active){
            opacity: .55;
        }
        &:focus-visible{
            outline: 2px solid #ffffff80;
            outline-offset: 2px;
        }
    }
    .Panel{
        display: flex;
        flex-direction: column;
        gap: .8rem;
        padding: 1rem;
        min-width: 0;
    }
    .Assets{
        display: flex;
        flex-direction: column;
        gap: .5rem;
    }
    .Asset{
        display: flex;
        align-items: center;
        gap: .8rem;
        padding: .8rem .85rem;
        border: 1px solid #ffffff12;
        border-radius: .75rem;
        background: #ffffff05;
        color: #fff;
        text-decoration: none;
        transition: background 150ms, border-color 150ms, transform 150ms;
        .AssetIcon{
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
                opacity: .85;
            }
        }
        .AssetTxt{
            display: flex;
            flex-direction: column;
            gap: .22rem;
            min-width: 0;
            flex: 1;
            b{
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: .8rem;
                font-weight: 600;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            small{
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: .35rem;
                font-size: .7rem;
                color: #ffffff66;
                .MiniBadge{
                    font-style: normal;
                    padding: .12rem .45rem;
                    border-radius: 99rem;
                    border: 1px solid #ffffff1f;
                    background: #ffffff09;
                    font-family: 'Lexend';
                    font-size: .58rem;
                    font-weight: 700;
                    letter-spacing: .06em;
                    text-transform: uppercase;
                    color: #ffffffa8;
                }
            }
        }
        .AssetArrow{
            width: 1.05rem;
            height: 1.05rem;
            opacity: .55;
            flex-shrink: 0;
            transition: opacity 150ms, transform 150ms;
        }
        &:hover{
            background: #ffffff09;
            border-color: #ffffff22;
            transform: translateY(-1px);
            .AssetArrow{
                opacity: 1;
                transform: translate(2px, -2px);
            }
        }
    }
    .Empty{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .6rem;
        padding: 1.1rem;
        border: 1px dashed #ffffff1c;
        border-radius: .75rem;
        background: #ffffff04;
        svg{
            width: 1.25rem;
            height: 1.25rem;
            color: #7ee787c7;
        }
        p{
            margin: 0;
            max-width: 34rem;
            font-size: .8rem;
            line-height: 1.6;
            color: #ffffff8c;
        }
    }
    .AllReleases{
        display: inline-flex;
        align-items: center;
        gap: .35rem;
        align-self: flex-end;
        margin-top: auto;
        padding-top: .4rem;
        font-size: .76rem;
        font-weight: 600;
        color: #ffffffa8;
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
@include movil(800px){
    .ReleaseCard{
        .Body{
            grid-template-columns: 1fr;
        }
        .Tabs{
            flex-direction: row;
            overflow-x: auto;
            padding: .8rem;
            border-right: 0;
            border-bottom: 1px solid #ffffff10;
            scrollbar-width: none;
            &::-webkit-scrollbar{
                display: none;
            }
        }
        .Tab{
            flex: 0 0 auto;
            width: auto;
            .TabLabel{
                overflow: visible;
            }
            i{
                margin-left: .2rem;
            }
        }
    }
}
@include movil(600px){
    .ReleaseCard{
        .ReleaseHead{
            padding: .9rem;
        }
        .Panel{
            padding: .8rem;
        }
        .Asset{
            padding: .7rem;
            .AssetTxt b{
                font-size: .72rem;
                white-space: normal;
                overflow-wrap: anywhere;
            }
        }
    }
}
</style>
