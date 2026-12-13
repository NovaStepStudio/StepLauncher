// Página única de acceso: entrar o crear cuenta con pestañas.
// Se pide solo nombre de usuario, correo y contraseña. Sin recupero:
// quien pierda su cuenta o tenga problemas va al Discord (bloque inferior).
// `?tab=` sincroniza la pestaña (login | register).
<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    IconLogin,
    IconUserPlus,
    IconEye,
    IconEyeOff,
    IconAlertCircle,
    IconAt,
    IconUser,
    IconMail,
    IconLock,
    IconLoader2,
    IconBrandDiscord,
    IconArrowUpRight,
} from '@tabler/icons-vue';
import SliderTabs from '@/Auth/Components/SliderTabs.vue';
import { useAuth } from '@/Auth/Composables/useAuth';
import { validarIdentificador, validarEmail, validarUsername, validarPassword } from '@/Auth/validation';
import { ApiError } from '@/Auth/Api';

// Servidor oficial de Discord de la comunidad (mismo enlace que el footer).
const DISCORD_URL = 'https://discord.gg/37dYy9apwE';

type Tab = 'login' | 'register';

const ruta = useRoute();
const router = useRouter();
const { login, register, ocupado } = useAuth();

const pestanas = [
    { key: 'login', label: 'Entrar', icon: IconLogin },
    { key: 'register', label: 'Crear cuenta', icon: IconUserPlus },
] as const;

function tabDe(query: unknown): Tab {
    if (query === 'register') return query;
    return 'login';
}

// --- Pestaña activa (sincronizada con ?tab=) ---------------------------------
const tab = ref<Tab>(tabDe(ruta.query.tab));

watch(
    () => ruta.query.tab,
    (nueva) => {
        tab.value = tabDe(nueva);
    },
);

watch(tab, (nueva) => {
    router.replace({ path: '/auth', query: { ...ruta.query, tab: nueva } });
});

function destino(): string {
    const next = ruta.query.next;
    return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

// --- Formulario de entrar ------------------------------------------------------
const identifier = ref('');
const password = ref('');
const verClaveLogin = ref(false);
const errorIdentificador = ref('');
const errorClaveLogin = ref('');
const errorLogin = ref('');

async function enviarLogin() {
    errorIdentificador.value = validarIdentificador(identifier.value);
    errorClaveLogin.value = password.value ? '' : 'Ingresá tu contraseña.';
    errorLogin.value = '';
    if (errorIdentificador.value || errorClaveLogin.value) return;
    try {
        await login(identifier.value, password.value);
        await router.push(destino());
    } catch (err) {
        errorLogin.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    }
}

// --- Formulario de registro -----------------------------------------------------
const username = ref('');
const email = ref('');
const nuevaClave = ref('');
const verClaveRegistro = ref(false);
const errorUsername = ref('');
const errorEmail = ref('');
const errorClaveRegistro = ref('');
const errorRegister = ref('');

async function enviarRegistro() {
    errorUsername.value = validarUsername(username.value);
    errorEmail.value = validarEmail(email.value);
    errorClaveRegistro.value = validarPassword(nuevaClave.value);
    errorRegister.value = '';
    if (errorUsername.value || errorEmail.value || errorClaveRegistro.value) return;
    try {
        await register(email.value, username.value, nuevaClave.value);
        await router.push(destino());
    } catch (err) {
        errorRegister.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    }
}
</script>

<template>
    <div class="Auth">
        <div class="Inner">
            <header class="Head">
                <span class="Tag sl-enter" style="--sl-delay: 0s">
                    <IconUser stroke="2" />
                    Cuenta StepLauncher
                </span>
                <h1 :key="tab" class="Title sl-fade" style="--sl-delay: .08s">
                    {{ tab === 'login' ? 'Entrar a tu cuenta' : 'Crear tu cuenta' }}
                </h1>
                <p class="Bajada sl-enter" style="--sl-delay: .16s">
                    {{ tab === 'login' ? 'Iniciá sesión con tu correo o tu nombre de usuario.' : 'Un nombre, un correo y una contraseña. Nada más.' }}
                </p>
            </header>

            <div class="Card" v-reveal>
                <SliderTabs v-model="tab" :tabs="pestanas" />

                <form v-if="tab === 'login'" class="Form sl-fade" @submit.prevent="enviarLogin" novalidate>
                    <div class="Field">
                        <label for="auth-id">Correo o usuario</label>
                        <div class="InputRow" :class="{ error: !!errorIdentificador }">
                            <IconAt stroke="2" />
                            <input
                                id="auth-id"
                                v-model="identifier"
                                type="text"
                                autocomplete="username"
                                autocapitalize="none"
                                spellcheck="false"
                                placeholder="Steve_01 o correo@ejemplo.com"
                                :aria-invalid="!!errorIdentificador"
                                @input="errorIdentificador = ''"
                            >
                        </div>
                        <small v-if="errorIdentificador" class="FieldError">{{ errorIdentificador }}</small>
                    </div>
                    <div class="Field">
                        <label for="auth-pass">Contraseña</label>
                        <div class="InputRow" :class="{ error: !!errorClaveLogin }">
                            <IconLock stroke="2" />
                            <input
                                id="auth-pass"
                                v-model="password"
                                :type="verClaveLogin ? 'text' : 'password'"
                                autocomplete="current-password"
                                placeholder="Tu contraseña"
                                :aria-invalid="!!errorClaveLogin"
                                @input="errorClaveLogin = ''"
                            >
                            <button type="button" class="IconBtn" :aria-label="verClaveLogin ? 'Ocultar contraseña' : 'Mostrar contraseña'" @click="verClaveLogin = !verClaveLogin">
                                <component :is="verClaveLogin ? IconEyeOff : IconEye" stroke="2" />
                            </button>
                        </div>
                        <small v-if="errorClaveLogin" class="FieldError">{{ errorClaveLogin }}</small>
                    </div>
                    <p v-if="errorLogin" class="FormError" role="alert">
                        <IconAlertCircle stroke="2" />
                        {{ errorLogin }}
                    </p>
                    <button class="BtnPrimary" type="submit" :disabled="ocupado">
                        <IconLoader2 v-if="ocupado" class="Spin" stroke="2" />
                        <IconLogin v-else stroke="2" />
                        {{ ocupado ? 'Entrando...' : 'Entrar' }}
                    </button>
                </form>

                <form v-else class="Form sl-fade" @submit.prevent="enviarRegistro" novalidate>
                    <div class="Field">
                        <label for="auth-user">Nombre de usuario</label>
                        <div class="InputRow" :class="{ error: !!errorUsername }">
                            <IconUser stroke="2" />
                            <input
                                id="auth-user"
                                v-model="username"
                                type="text"
                                autocomplete="username"
                                autocapitalize="none"
                                spellcheck="false"
                                placeholder="Steve_01"
                                :aria-invalid="!!errorUsername"
                                @input="errorUsername = ''"
                            >
                        </div>
                        <small v-if="errorUsername" class="FieldError">{{ errorUsername }}</small>
                        <small v-else class="Hint">De 3 a 20 caracteres: letras, números y . _ -</small>
                    </div>
                    <div class="Field">
                        <label for="auth-email">Correo</label>
                        <div class="InputRow" :class="{ error: !!errorEmail }">
                            <IconMail stroke="2" />
                            <input
                                id="auth-email"
                                v-model="email"
                                type="email"
                                autocomplete="email"
                                autocapitalize="none"
                                spellcheck="false"
                                placeholder="correo@ejemplo.com"
                                :aria-invalid="!!errorEmail"
                                @input="errorEmail = ''"
                            >
                        </div>
                        <small v-if="errorEmail" class="FieldError">{{ errorEmail }}</small>
                    </div>
                    <div class="Field">
                        <label for="auth-new">Contraseña</label>
                        <div class="InputRow" :class="{ error: !!errorClaveRegistro }">
                            <IconLock stroke="2" />
                            <input
                                id="auth-new"
                                v-model="nuevaClave"
                                :type="verClaveRegistro ? 'text' : 'password'"
                                autocomplete="new-password"
                                placeholder="Mínimo 8 caracteres"
                                :aria-invalid="!!errorClaveRegistro"
                                @input="errorClaveRegistro = ''"
                            >
                            <button type="button" class="IconBtn" :aria-label="verClaveRegistro ? 'Ocultar contraseña' : 'Mostrar contraseña'" @click="verClaveRegistro = !verClaveRegistro">
                                <component :is="verClaveRegistro ? IconEyeOff : IconEye" stroke="2" />
                            </button>
                        </div>
                        <small v-if="errorClaveRegistro" class="FieldError">{{ errorClaveRegistro }}</small>
                    </div>
                    <p v-if="errorRegister" class="FormError" role="alert">
                        <IconAlertCircle stroke="2" />
                        {{ errorRegister }}
                    </p>
                    <button class="BtnPrimary" type="submit" :disabled="ocupado">
                        <IconLoader2 v-if="ocupado" class="Spin" stroke="2" />
                        <IconUserPlus v-else stroke="2" />
                        {{ ocupado ? 'Creando tu cuenta...' : 'Crear mi cuenta' }}
                    </button>
                    <p class="Legal">
                        Al crear tu cuenta aceptás los
                        <RouterLink to="/terms">Términos</RouterLink>
                        y la
                        <RouterLink to="/privacy">Política de privacidad</RouterLink>.
                    </p>
                </form>
            </div>

            <a class="Help" :href="DISCORD_URL" target="_blank" rel="noopener" aria-label="Unite al Discord para recibir ayuda">
                <span class="HelpIcon"><IconBrandDiscord stroke="2" /></span>
                <span class="HelpTxt">
                    <b>¿Perdiste tu cuenta o tenés problemas?</b>
                    <small>Unite al Discord para recibir ayuda.</small>
                </span>
                <IconArrowUpRight class="HelpArrow" stroke="2" />
            </a>
        </div>
    </div>
</template>

<style scoped lang="scss">
.Auth{
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    background: #000;
    padding: 7.5rem 1.5rem 4rem 1.5rem;
    overflow: clip;
    // Fondo con la imagen 1.webp fundida a negro, mismo patrón que el hero
    // de Cuenta: la imagen se apaga hacia abajo y no pelea con el panel.
    &::before{
        content: '';
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        mask: linear-gradient(#0008 50%, transparent);
        background: linear-gradient(#000000b3, #000000b3), url('../../assets/background/1.webp');
        background-position: center center;
        background-size: cover;
        pointer-events: none;
    }
    .Inner{
        position: relative;
        z-index: 1;
        width: 100%;
        max-width: 26.5rem;
        display: flex;
        flex-direction: column;
        gap: 1.1rem;
    }
    .Head{
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: .85rem;
        text-align: center;
        .Tag{
            display: inline-flex;
            align-items: center;
            gap: .4rem;
            padding: .28rem .7rem;
            border-radius: 99rem;
            border: 1px solid #ffffff24;
            background: #ffffff0a;
            font-size: .68rem;
            text-transform: uppercase;
            letter-spacing: .12em;
            color: #ffffffc4;
            svg{
                width: .95rem;
                height: .95rem;
                opacity: .8;
            }
        }
        .Title{
            margin: 0;
            font-family: 'Lexend';
            font-size: clamp(1.9rem, 6vw, 2.6rem);
            font-weight: 650;
            line-height: 1.05;
            letter-spacing: -.03em;
            text-wrap: balance;
        }
        .Bajada{
            margin: 0;
            max-width: 22rem;
            font-size: .9rem;
            line-height: 1.6;
            color: #ffffff9e;
            text-wrap: balance;
        }
    }
    .Card{
        display: flex;
        flex-direction: column;
        gap: 1.15rem;
        padding: 1.4rem;
        border-radius: 1rem;
        border: 1px solid #ffffff14;
        background: #070708;
        box-shadow: 0 30px 80px -30px #000;
    }
    .Form{
        display: flex;
        flex-direction: column;
        gap: 1rem;
        .Field{
            display: flex;
            flex-direction: column;
            gap: .45rem;
            label{
                font-size: .68rem;
                font-weight: 600;
                font-family: 'Lexend';
                text-transform: uppercase;
                letter-spacing: .08em;
                color: #ffffff8a;
            }
            .InputRow{
                display: flex;
                align-items: center;
                gap: .55rem;
                padding: .15rem .4rem .15rem .85rem;
                border-radius: .65rem;
                border: 1px solid #ffffff20;
                background: #00000066;
                transition: border-color 150ms, box-shadow 150ms;
                &:focus-within{
                    border-color: #ffffff60;
                    box-shadow: 0 0 0 4px #ffffff0d;
                }
                &.error{
                    border-color: #ff9d9d80;
                }
                > svg{
                    flex-shrink: 0;
                    width: 1.05rem;
                    height: 1.05rem;
                    color: #ffffff73;
                }
                input{
                    flex: 1;
                    min-width: 0;
                    padding: .6rem .1rem;
                    border: 0;
                    outline: none;
                    background: transparent;
                    color: #fff;
                    font-size: .88rem;
                    font-family: inherit;
                    &::placeholder{
                        color: #ffffff45;
                    }
                }
                .IconBtn{
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    flex-shrink: 0;
                    width: 2.2rem;
                    height: 2.2rem;
                    padding: 0;
                    border-radius: .5rem;
                    border: 0;
                    background: transparent;
                    color: #ffffff8a;
                    cursor: pointer;
                    transition: background 150ms, color 150ms;
                    svg{
                        width: 1.05rem;
                        height: 1.05rem;
                    }
                    &:hover{
                        background: #ffffff0d;
                        color: #fff;
                    }
                }
            }
            .Hint{
                font-size: .7rem;
                color: #ffffff59;
            }
            .FieldError{
                font-size: .72rem;
                color: #ff9d9d;
            }
        }
        .FormError{
            display: flex;
            align-items: center;
            gap: .5rem;
            margin: 0;
            padding: .65rem .85rem;
            border-radius: .65rem;
            border: 1px solid #ff9d9d45;
            background: #ff6b6b14;
            font-size: .8rem;
            line-height: 1.5;
            svg{
                flex-shrink: 0;
                width: 1.1rem;
                height: 1.1rem;
                color: #ff9d9d;
            }
        }
        .BtnPrimary{
            display: flex;
            justify-content: center;
            align-items: center;
            gap: .45rem;
            width: 100%;
            padding: .82rem 1.3rem;
            border-radius: 99rem;
            border: 1px solid #fff;
            background: #fff;
            color: #000;
            font-size: .86rem;
            font-weight: 700;
            font-family: inherit;
            cursor: pointer;
            transition: filter 150ms, transform 150ms, opacity 150ms;
            svg{
                width: 1.1rem;
                height: 1.1rem;
                flex-shrink: 0;
            }
            .Spin{
                animation: sl-spin 900ms linear infinite;
            }
            &:hover:not(:disabled){
                filter: brightness(.86);
                transform: translateY(-1px);
            }
            &:disabled{
                opacity: .6;
                cursor: wait;
            }
        }
        .Legal{
            margin: 0;
            text-align: center;
            font-size: .72rem;
            line-height: 1.6;
            color: #ffffff73;
            a{
                color: #fff;
                text-underline-offset: 3px;
                &:hover{
                    opacity: .75;
                }
            }
        }
    }
    .Help{
        display: flex;
        align-items: center;
        gap: .8rem;
        padding: 1rem 1.1rem;
        border-radius: 1rem;
        border: 1px solid #ffffff14;
        background: #ffffff05;
        color: #fff;
        text-decoration: none;
        transition: border-color 150ms, background 150ms, transform 150ms;
        .HelpIcon{
            display: flex;
            justify-content: center;
            align-items: center;
            flex-shrink: 0;
            width: 2.35rem;
            height: 2.35rem;
            border-radius: .65rem;
            border: 1px solid #ffffff16;
            background: #ffffff08;
            svg{
                width: 1.15rem;
                height: 1.15rem;
                opacity: .9;
            }
        }
        .HelpTxt{
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
            gap: .15rem;
            b{
                font-family: 'Lexend';
                font-size: .85rem;
                font-weight: 600;
            }
            small{
                font-size: .75rem;
                line-height: 1.5;
                color: #ffffff73;
            }
        }
        .HelpArrow{
            flex-shrink: 0;
            width: 1.05rem;
            height: 1.05rem;
            color: #ffffff8a;
        }
        &:hover{
            border-color: #ffffff2e;
            background: #ffffff0a;
            transform: translateY(-1px);
        }
    }
}
@keyframes sl-spin{
    to{ transform: rotate(360deg); }
}
@media (max-width: 600px){
    .Auth{
        padding: 6rem 1rem 3rem 1rem;
        .Card{
            padding: 1.1rem;
        }
        .Form{
            .BtnPrimary{
                min-height: 2.75rem;
            }
        }
        .Help{
            padding: .9rem;
        }
    }
}
@media (prefers-reduced-motion: reduce){
    .Auth{
        .Form{
            .BtnPrimary{
                .Spin{
                    animation: none;
                }
                &:hover:not(:disabled){
                    transform: none;
                }
            }
        }
        .Help{
            &:hover{
                transform: none;
            }
        }
    }
}
</style>
