<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { IconBrandGithub, IconMenu2, IconLogout } from '@tabler/icons-vue';
import { useAuth } from '@/Auth/Composables/useAuth';

const open = ref(false);
const conScroll = ref(false);
const router = useRouter();
const { autenticado, nombre, profile, logout } = useAuth();
const inicial = computed(() => (nombre.value.trim().charAt(0) || '?').toUpperCase());

// Si el avatar no carga (URL rota o bucket sin lectura pública), se muestra
// la inicial en vez de una imagen rota.
const avatarRoto = ref(false);

watch(
    () => profile.value?.avatarUrl,
    () => {
        avatarRoto.value = false;
    },
);

async function salir() {
    open.value = false;
    await logout();
    await router.push('/');
}

function actualizarScroll(): void {
    conScroll.value = window.scrollY > 24;
}

onMounted(() => {
    actualizarScroll();
    window.addEventListener('scroll', actualizarScroll, { passive: true });
});

onUnmounted(() => {
    window.removeEventListener('scroll', actualizarScroll);
});

</script>

<template>
    <header class="Header" :class="{ scrolled: conScroll }">
        <div class="Shell">
            <RouterLink class="Brand" to="/" @click="open = false">
                <img src="../../assets/logo-step-white.png" alt="StepLauncher" loading="eager" decoding="async">
                <b>StepLauncher</b>
            </RouterLink>
            <nav class="Links" aria-label="Navegación principal">
                <RouterLink to="/">Inicio</RouterLink>
                <RouterLink to="/download">Descarga</RouterLink>
                <RouterLink to="/docs">Docs</RouterLink>
                <RouterLink to="/faq">FAQ</RouterLink>
                <RouterLink to="/about">Acerca De</RouterLink>
                <a class="Github" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                    <IconBrandGithub stroke="2" />
                    Github
                </a>
                <template v-if="autenticado">
                    <RouterLink class="Account" to="/dashboard" :title="nombre">
                        <span class="AvWrap" :class="{ on: profile?.launcherOnline }">
                            <img v-if="profile?.avatarUrl && !avatarRoto" :src="profile.avatarUrl" alt="" @error="avatarRoto = true">
                            <i v-else>{{ inicial }}</i>
                        </span>
                        <b>{{ nombre }}</b>
                    </RouterLink>
                    <button class="Exit" type="button" aria-label="Cerrar sesión" title="Cerrar sesión" @click="salir">
                        <IconLogout stroke="2" />
                    </button>
                </template>
                <template v-else>
                    <RouterLink class="Accent" to="/auth">Entrar</RouterLink>
                </template>
            </nav>
            <button class="MenuBtn" type="button" :aria-expanded="open" aria-label="Menú" @click="open = !open">
                <IconMenu2 stroke="2" />
            </button>
        </div>
        <div v-if="open" class="Menu">
            <RouterLink to="/" @click="open = false">Inicio</RouterLink>
            <RouterLink to="/download" @click="open = false">Descarga</RouterLink>
            <RouterLink to="/docs" @click="open = false">Docs</RouterLink>
            <RouterLink to="/faq" @click="open = false">FAQ</RouterLink>
            <RouterLink to="/about" @click="open = false">Acerca De</RouterLink>
            <a href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                <IconBrandGithub stroke="2" />
                Github
            </a>
            <template v-if="autenticado">
                <RouterLink to="/dashboard" @click="open = false">Panel ({{ nombre }})</RouterLink>
                <button class="ExitMenu" type="button" @click="salir">
                    <IconLogout stroke="2" />
                    Cerrar sesión
                </button>
            </template>
            <template v-else>
                <RouterLink to="/auth" @click="open = false">Entrar</RouterLink>
            </template>
        </div>
    </header>
</template>

<style scoped lang="scss">
.Header{
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    padding-top: .8rem;
    z-index: 100;
    box-sizing: border-box;
    pointer-events: none;
    transition: padding-top 200ms ease;
    &.scrolled{
        padding-top: .5rem;
        .Shell{
            border-color: #ffffff24;
            background: #050506f2;
            box-shadow: 0 22px 60px -24px #000000f2, 0 0 0 1px #ffffff08 inset;
        }
    }
    .Shell{
        pointer-events: auto;
        width: min(calc(100% - 4rem), 78rem);
        min-height: 3.7rem;
        padding: .45rem .55rem .45rem .85rem;
        margin-inline: auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1.25rem;
        border: 1px solid #ffffff1a;
        border-radius: 99rem;
        background: #050506d9;
        backdrop-filter: blur(18px) saturate(1.25);
        box-shadow: 0 18px 50px -22px #000000e6, 0 0 0 1px #ffffff06 inset;
        box-sizing: border-box;
        transition: background 200ms ease, border-color 200ms ease, box-shadow 200ms ease;
    }
    .Brand{
        display: flex;
        align-items: center;
        gap: .65rem;
        flex-shrink: 0;
        text-decoration: none;
        color: #fff;
        img{
            width: 2rem;
            height: 2rem;
            object-fit: contain;
        }
        b{
            font-family: 'Lexend';
            font-size: 1rem;
            font-weight: 600;
            letter-spacing: -.02em;
        }
    }
    .Links{
        display: flex;
        align-items: center;
        gap: .2rem;
        a{
            display: flex;
            align-items: center;
            gap: .4rem;
            padding: .5rem .78rem;
            border-radius: 99rem;
            font-size: .82rem;
            color: #ffffff9e;
            text-decoration: none;
            white-space: nowrap;
            transition: background 150ms, color 150ms;
            svg{
                width: 1rem;
                height: 1rem;
            }
            &:hover{
                background: #ffffff0d;
                color: #fff;
            }
            &.router-link-exact-active{
                background: #ffffff14;
                color: #fff;
            }
        }
        .Accent{
            margin-left: .35rem;
            padding: .55rem 1rem;
            background: #fff;
            color: #000;
            font-weight: 600;
            &:hover{
                background: #e6e6e6;
                color: #000;
            }
            &.router-link-exact-active{
                background: #fff;
                color: #000;
            }
        }
        .Account{
            gap: .45rem;
            padding: .3rem .7rem .3rem .3rem;
            border: 1px solid #ffffff24;
            background: #ffffff0a;
            img,
            i{
                width: 1.5rem;
                height: 1.5rem;
                border-radius: 99rem;
                object-fit: cover;
            }
            i{
                display: flex;
                justify-content: center;
                align-items: center;
                font-style: normal;
                font-family: 'Lexend';
                font-size: .7rem;
                font-weight: 700;
                background: #ffffff20;
                color: #fff;
            }
            .AvWrap{
                position: relative;
                display: flex;
                flex-shrink: 0;
                &.on{
                    img,
                    i{
                        outline: 2px solid #4caf50;
                        outline-offset: 1px;
                        box-shadow: 0 0 10px #4caf5066;
                    }
                }
            }
            b{
                max-width: 7rem;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                font-size: .78rem;
                font-weight: 600;
            }
            &:hover{
                background: #ffffff14;
                border-color: #ffffff3d;
            }
        }
        .Exit{
            display: flex;
            justify-content: center;
            align-items: center;
            width: 2.15rem;
            height: 2.15rem;
            border-radius: 99rem;
            border: 1px solid transparent;
            background: transparent;
            color: #ffffff9e;
            cursor: pointer;
            transition: background 150ms, color 150ms;
            svg{
                width: 1rem;
                height: 1rem;
            }
            &:hover{
                background: #ffffff10;
                color: #fff;
            }
        }
    }
    .MenuBtn{
        display: none;
        justify-content: center;
        align-items: center;
        width: 2.4rem;
        height: 2.4rem;
        border-radius: 99rem;
        border: 1px solid #ffffff24;
        background: #ffffff0a;
        color: #fff;
        cursor: pointer;
        svg{
            width: 1.2rem;
            height: 1.2rem;
        }
    }
    .Menu{
        display: none;
        pointer-events: auto;
    }
}
@media (max-width: 1000px){
    .Header{
        .Shell{
            width: calc(100% - 2rem);
        }
        .Links{
            gap: .1rem;
            a{
                padding: .48rem .6rem;
                font-size: .78rem;
            }
            .Accent{
                padding: .52rem .85rem;
            }
            .Account b{
                max-width: 5rem;
            }
        }
    }
}
@media (max-width: 800px){
    .Header{
        .Shell{
            width: calc(100% - 2rem);
            min-height: 3.45rem;
            padding: .4rem .45rem .4rem .75rem;
        }
        .Links{
            display: none;
        }
        .MenuBtn{
            display: flex;
        }
        .Menu{
            position: absolute;
            top: calc(100% + .6rem);
            left: 1rem;
            right: 1rem;
            display: flex;
            flex-direction: column;
            gap: .15rem;
            padding: .55rem;
            border: 1px solid #ffffff18;
            border-radius: 1rem;
            background: #050506f7;
            box-shadow: 0 24px 60px -24px #000;
            box-sizing: border-box;
            a{
                display: flex;
                align-items: center;
                gap: .5rem;
                padding: .68rem .8rem;
                border-radius: .65rem;
                font-size: .88rem;
                color: #ffffffa6;
                text-decoration: none;
                svg{
                    width: 1rem;
                    height: 1rem;
                }
                &:hover{
                    background: #ffffff10;
                    color: #fff;
                }
                &.router-link-exact-active{
                    background: #ffffff10;
                    color: #fff;
                }
            }
            .ExitMenu{
                display: flex;
                align-items: center;
                gap: .5rem;
                padding: .68rem .8rem;
                border-radius: .65rem;
                border: 0;
                background: transparent;
                font-size: .88rem;
                font-family: inherit;
                color: #ffffffa6;
                cursor: pointer;
                text-align: left;
                svg{
                    width: 1rem;
                    height: 1rem;
                }
                &:hover{
                    background: #ffffff10;
                    color: #fff;
                }
            }
        }
    }
}
</style>
