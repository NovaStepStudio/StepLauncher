// Panel de la cuenta: barra lateral (Resumen, Apariencia, Configuración,
// Sesión) y cerrar sesión. Solo la cuenta: avatar, skin, capa, usuario y bio.
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
    IconHome,
    IconShirt,
    IconSettings,
    IconShieldCheck,
    IconLogout,
    IconUser,
    IconUpload,
    IconCheck,
    IconPencil,
    IconEye,
    IconEyeOff,
    IconAlertCircle,
    IconCircleCheck,
    IconBrandDiscord,
} from '@tabler/icons-vue';
import SkinStage from './Components/SkinStage.vue';
import { useAuth } from '@/Auth/Composables/useAuth';
import { actualizarPerfil, subirAvatar, subirSkin, subirCapa, revocarSesionLauncher, ApiError } from '@/Auth/Api';
import { validarUsername, validarBio } from '@/Auth/validation';

const DISCORD_URL = 'https://discord.gg/37dYy9apwE';

const NAV = [
    { key: 'resumen', label: 'Resumen', icon: IconHome },
    { key: 'apariencia', label: 'Apariencia', icon: IconShirt },
    { key: 'configuracion', label: 'Configuración', icon: IconSettings },
    { key: 'sesion', label: 'Sesión', icon: IconShieldCheck },
] as const;

type Seccion = (typeof NAV)[number]['key'];
const seccion = ref<Seccion>('resumen');

const router = useRouter();
const { nombre, profile, conAuth, logout, refrescarPerfil } = useAuth();

const cargando = ref(true);
const errorCarga = ref('');
const guardando = ref(false);
const saliendo = ref(false);
const errorGeneral = ref('');
const aviso = ref('');

const username = ref('');
const bio = ref('');
const errorUsername = ref('');
const errorBio = ref('');

// Sincroniza los campos solo al cargar una cuenta nueva (no pisa lo tecleado).
const sincronizadoId = ref('');
watch(
    () => profile.value,
    (p) => {
        if (p && p.id !== sincronizadoId.value) {
            sincronizadoId.value = p.id;
            username.value = p.username ?? '';
            bio.value = p.bio ?? '';
        }
    },
    { immediate: true },
);

// Aviso al cambiar el nombre: el UUID de Minecraft se deriva del nombre.
const cambiaUsername = computed(
    () => !!username.value.trim() && username.value.trim().toLowerCase() !== (profile.value?.username ?? '').toLowerCase(),
);

const bioLongitud = computed(() => bio.value.length);

// El botón de guardar solo aparece cuando el contenido cambió de verdad.
const hayCambios = computed(
    () => username.value.trim() !== (profile.value?.username ?? '') || bio.value !== (profile.value?.bio ?? ''),
);
const inicial = computed(() => (nombre.value.trim().charAt(0) || '?').toUpperCase());

// El correo va oculto por defecto (seguro para compartir pantalla): se
// revela 15 segundos con el botón del ojo y se vuelve a ocultar solo.
const emailVisible = ref(false);
let temporizadorEmail: ReturnType<typeof setTimeout> | null = null;

const emailOculto = computed(() => {
    const email = profile.value?.email || '';
    const partes = email.split('@');
    const local = partes[0] || '';
    const dominio = partes[1] || '';
    if (!local || !dominio) return '—';
    return `${local.charAt(0)}••••••@${dominio}`;
});

const emailTexto = computed(() => (emailVisible.value && profile.value?.email ? profile.value.email : emailOculto.value));

function alternarEmail() {
    if (temporizadorEmail) clearTimeout(temporizadorEmail);
    if (emailVisible.value) {
        emailVisible.value = false;
        return;
    }
    emailVisible.value = true;
    temporizadorEmail = setTimeout(() => {
        emailVisible.value = false;
        temporizadorEmail = null;
    }, 15000);
}

function fechaCorta(iso: string | null | undefined): string {
    if (!iso) return '—';
    try {
        return new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
        return '—';
    }
}

function fechaYHora(iso: string | null | undefined): string {
    if (!iso) return '—';
    try {
        return new Date(iso).toLocaleString('es-AR', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return '—';
    }
}

onMounted(async () => {
    try {
        await refrescarPerfil();
    } catch (err) {
        errorCarga.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    } finally {
        cargando.value = false;
    }
});

async function recargar() {
    cargando.value = true;
    errorCarga.value = '';
    try {
        await refrescarPerfil();
    } catch (err) {
        errorCarga.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    } finally {
        cargando.value = false;
    }
}

async function guardar() {
    errorUsername.value = validarUsername(username.value);
    errorBio.value = validarBio(bio.value);
    errorGeneral.value = '';
    aviso.value = '';
    if (errorUsername.value || errorBio.value) return;
    guardando.value = true;
    try {
        const actualizado = await conAuth((token) =>
            actualizarPerfil(token, { username: username.value.trim(), bio: bio.value }),
        );
        profile.value = actualizado;
        aviso.value = 'Cambios guardados.';
    } catch (err) {
        errorGeneral.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    } finally {
        guardando.value = false;
    }
}

const revocando = ref(false);
const avisoLauncher = ref('');

async function revocarLauncher() {
    if (revocando.value) return;
    revocando.value = true;
    avisoLauncher.value = '';
    try {
        await conAuth((token) => revocarSesionLauncher(token));
        if (profile.value) profile.value.launcherOnline = false;
        avisoLauncher.value = 'Sesión del launcher cerrada.';
    } catch (err) {
        avisoLauncher.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    } finally {
        revocando.value = false;
    }
}

async function salir() {
    saliendo.value = true;
    try {
        await logout();
        await router.push('/');
    } finally {
        saliendo.value = false;
    }
}

// --- Avatar -------------------------------------------------------------------

const previo = ref('');
const pendiente = ref<File | null>(null);
const subiendoAvatar = ref(false);
const errorAvatar = ref('');
const avisoAvatar = ref('');
const avatarRoto = ref(false);

watch(
    () => profile.value?.avatarUrl,
    () => {
        avatarRoto.value = false;
    },
);

const TIPOS_AVATAR = ['image/png', 'image/jpeg', 'image/webp'];
const AVATAR_MIN_PX = 128;
const AVATAR_MAX_PX = 512;
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

function dimensiones(url: string): Promise<{ w: number; h: number }> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => reject(new Error('no-imagen'));
        img.src = url;
    });
}

async function elegirAvatar(evento: Event) {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files && input.files[0] ? input.files[0] : null;
    errorAvatar.value = '';
    avisoAvatar.value = '';
    if (previo.value) URL.revokeObjectURL(previo.value);
    previo.value = '';
    pendiente.value = null;
    if (!archivo) return;
    if (!TIPOS_AVATAR.includes(archivo.type)) {
        errorAvatar.value = 'Solo se permiten imágenes PNG, JPEG o WebP.';
        return;
    }
    if (archivo.size > AVATAR_MAX_BYTES) {
        errorAvatar.value = 'El avatar puede pesar como máximo 5 MB.';
        return;
    }
    const url = URL.createObjectURL(archivo);
    try {
        const dims = await dimensiones(url);
        if (dims.w !== dims.h) {
            errorAvatar.value = 'La imagen tiene que ser cuadrada (relación 1:1).';
            URL.revokeObjectURL(url);
            return;
        }
        if (dims.w < AVATAR_MIN_PX || dims.w > AVATAR_MAX_PX) {
            errorAvatar.value = `El avatar debe medir entre ${AVATAR_MIN_PX}×${AVATAR_MIN_PX} y ${AVATAR_MAX_PX}×${AVATAR_MAX_PX} píxeles (la tuya es de ${dims.w}×${dims.h}).`;
            URL.revokeObjectURL(url);
            return;
        }
    } catch {
        errorAvatar.value = 'No se pudo leer esa imagen.';
        URL.revokeObjectURL(url);
        return;
    }
    pendiente.value = archivo;
    previo.value = url;
}

async function subirAvatarArchivo() {
    if (!pendiente.value || subiendoAvatar.value) return;
    subiendoAvatar.value = true;
    errorAvatar.value = '';
    avisoAvatar.value = '';
    try {
        const res = await conAuth((token) => subirAvatar(token, pendiente.value as File));
        if (profile.value) profile.value.avatarUrl = res.avatarUrl;
        avatarRoto.value = false;
        avisoAvatar.value = 'Avatar actualizado.';
        pendiente.value = null;
        if (previo.value) URL.revokeObjectURL(previo.value);
        previo.value = '';
    } catch (err) {
        errorAvatar.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    } finally {
        subiendoAvatar.value = false;
    }
}

// --- Skin y capa ---------------------------------------------------------------

// Modelo de brazos elegido para la skin (Steve clásico o Alex delgado).
// Arranca con el guardado en el perfil y se envía al subir.
const modeloSkin = ref<'classic' | 'slim'>('classic');
watch(
    () => profile.value,
    (p) => {
        if (p && p.id !== sincronizadoId.value) return;
        if (p) modeloSkin.value = p.skinModel === 'slim' ? 'slim' : 'classic';
    },
);

// Controles de la vista previa 3D (solo afectan la vista, no se guardan).
// Compartidos entre Resumen y Apariencia: lo que elegís en un lado se ve igual en el otro.
const rotAuto = ref(false);
const usarElytra = ref(false);
type AnimacionVista = 'idle' | 'walk' | 'run' | 'crouch' | 'hit' | 'flying' | 'wave' | 'swim' | 'none';
const animVista = ref<AnimacionVista>('idle');
const ANIMACIONES: Array<{ key: AnimacionVista; label: string }> = [
    { key: 'idle', label: 'Quieta' },
    { key: 'walk', label: 'Caminar' },
    { key: 'run', label: 'Correr' },
    { key: 'crouch', label: 'Agachada' },
    { key: 'hit', label: 'Pegar' },
    { key: 'flying', label: 'Volar' },
    { key: 'wave', label: 'Saludar' },
    { key: 'swim', label: 'Nadar' },
    { key: 'none', label: 'Ninguna' },
];

const previoSkin = ref('');
const pendienteSkin = ref<File | null>(null);
const subiendoSkin = ref(false);
const errorSkin = ref('');
const avisoSkin = ref('');

const previoCape = ref('');
const pendienteCape = ref<File | null>(null);
const subiendoCape = ref(false);
const errorCape = ref('');
const avisoCape = ref('');

const TEXTURA_MAX_BYTES = 1024 * 1024;

function errorTextura(archivo: File): string {
    if (archivo.type !== 'image/png') return 'Solo se permiten archivos PNG.';
    if (archivo.size > TEXTURA_MAX_BYTES) return 'La textura puede pesar como máximo 1 MB.';
    return '';
}

function elegirSkin(evento: Event) {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files && input.files[0] ? input.files[0] : null;
    errorSkin.value = '';
    avisoSkin.value = '';
    if (previoSkin.value) URL.revokeObjectURL(previoSkin.value);
    previoSkin.value = '';
    pendienteSkin.value = null;
    if (!archivo) return;
    const mala = errorTextura(archivo);
    if (mala) {
        errorSkin.value = mala;
        return;
    }
    pendienteSkin.value = archivo;
    previoSkin.value = URL.createObjectURL(archivo);
}

async function subirSkinArchivo() {
    if (!pendienteSkin.value || subiendoSkin.value) return;
    subiendoSkin.value = true;
    errorSkin.value = '';
    avisoSkin.value = '';
    try {
        const res = await conAuth((token) => subirSkin(token, pendienteSkin.value as File, modeloSkin.value));
        if (profile.value) {
            profile.value.skinUrl = res.skinUrl;
            profile.value.skinModel = res.skinModel;
        }
        avisoSkin.value = 'Skin actualizada.';
        pendienteSkin.value = null;
        if (previoSkin.value) URL.revokeObjectURL(previoSkin.value);
        previoSkin.value = '';
    } catch (err) {
        errorSkin.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    } finally {
        subiendoSkin.value = false;
    }
}

function elegirCapa(evento: Event) {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files && input.files[0] ? input.files[0] : null;
    errorCape.value = '';
    avisoCape.value = '';
    if (previoCape.value) URL.revokeObjectURL(previoCape.value);
    previoCape.value = '';
    pendienteCape.value = null;
    if (!archivo) return;
    const mala = errorTextura(archivo);
    if (mala) {
        errorCape.value = mala;
        return;
    }
    pendienteCape.value = archivo;
    previoCape.value = URL.createObjectURL(archivo);
}

async function subirCapaArchivo() {
    if (!pendienteCape.value || subiendoCape.value) return;
    subiendoCape.value = true;
    errorCape.value = '';
    avisoCape.value = '';
    try {
        const res = await conAuth((token) => subirCapa(token, pendienteCape.value as File));
        if (profile.value) profile.value.capeUrl = res.capeUrl;
        avisoCape.value = 'Capa actualizada.';
        pendienteCape.value = null;
        if (previoCape.value) URL.revokeObjectURL(previoCape.value);
        previoCape.value = '';
    } catch (err) {
        errorCape.value = err instanceof ApiError ? err.message : 'Servicio no disponible. Probá más tarde.';
    } finally {
        subiendoCape.value = false;
    }
}

const skinVista = computed(() => previoSkin.value || profile.value?.skinUrl || null);
const capeVista = computed(() => previoCape.value || profile.value?.capeUrl || null);

onBeforeUnmount(() => {
    if (temporizadorEmail) clearTimeout(temporizadorEmail);
    if (previo.value) URL.revokeObjectURL(previo.value);
    if (previoSkin.value) URL.revokeObjectURL(previoSkin.value);
    if (previoCape.value) URL.revokeObjectURL(previoCape.value);
});
</script>

<template>
    <div class="Dashboard">
        <div class="Shell">
            <aside class="Side">
                <div class="SideUser">
                    <span class="SideAvatar">
                        <img v-if="profile?.avatarUrl && !avatarRoto" :src="profile.avatarUrl" alt="" @error="avatarRoto = true">
                        <i v-else>{{ inicial }}</i>
                    </span>
                    <span class="SideUserTxt">
                        <b>{{ nombre || 'Tu cuenta' }}</b>
                        <small>{{ profile?.email ? emailTexto : '' }}</small>
                    </span>
                </div>
                <nav class="Nav" aria-label="Secciones de la cuenta">
                    <button
                        v-for="item in NAV"
                        :key="item.key"
                        type="button"
                        class="NavBtn"
                        :class="{ active: seccion === item.key }"
                        :aria-current="seccion === item.key ? 'page' : undefined"
                        @click="seccion = item.key"
                    >
                        <component :is="item.icon" stroke="2" />
                        <span>{{ item.label }}</span>
                    </button>
                </nav>
                <button type="button" class="NavBtn danger" :disabled="saliendo" @click="salir">
                    <IconLogout stroke="2" />
                    <span>{{ saliendo ? 'Saliendo...' : 'Cerrar sesión' }}</span>
                </button>
            </aside>

            <main class="Main">
                <p v-if="cargando" class="State">Cargando tu cuenta...</p>
                <div v-else-if="errorCarga" class="BloqueError">
                    <p class="FormError" role="alert">
                        <IconAlertCircle stroke="2" />
                        {{ errorCarga }}
                    </p>
                    <button type="button" class="GhostBtn" @click="recargar">Reintentar</button>
                </div>

                <template v-else>
                    <!-- Resumen -->
                    <section v-if="seccion === 'resumen'" class="Section">
                        <div class="SectionHead">
                            <span class="Tag"><IconHome stroke="2" /> Resumen</span>
                            <h2>Tu cuenta de un vistazo.</h2>
                            <p>Perfil, datos clave y tu jugador en 3D.</p>
                        </div>
                        <div class="ResumenGrid">
                        <div class="Card">
                            <div class="ResumenTop">
                                <span class="Preview big">
                                    <img v-if="profile?.avatarUrl && !avatarRoto" :src="profile.avatarUrl" alt="" @error="avatarRoto = true">
                                    <span v-else class="Initial">{{ inicial }}</span>
                                </span>
                                <div class="ResumenTxt">
                                    <h3>{{ nombre || 'Tu cuenta' }}</h3>
                                    <p class="BioTxt">{{ profile?.bio || 'Sin descripción todavía.' }}</p>
                                    <div class="ResumenBtns">
                                        <button type="button" class="GhostBtn" @click="seccion = 'configuracion'">
                                            <IconPencil stroke="2" />
                                            Editar cuenta
                                        </button>
                                        <button type="button" class="GhostBtn" @click="seccion = 'apariencia'">
                                            <IconShirt stroke="2" />
                                            Apariencia
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div class="MetaGrid">
                                <div class="Meta">
                                    <span>Correo</span>
                                    <div class="MetaVal">
                                        <b>{{ emailTexto }}</b>
                                        <button v-if="profile?.email" type="button" class="EyeBtn" :aria-label="emailVisible ? 'Ocultar correo' : 'Mostrar correo'" :title="emailVisible ? 'Ocultar (se oculta solo)' : 'Mostrar 15 segundos'" @click="alternarEmail">
                                            <component :is="emailVisible ? IconEyeOff : IconEye" stroke="2" />
                                        </button>
                                    </div>
                                </div>
                                <div class="Meta">
                                    <span>UUID de Minecraft</span>
                                    <b class="Mono">{{ profile?.mcUuid ?? '—' }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Miembro desde</span>
                                    <b>{{ fechaCorta(profile?.createdAt) }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Última sesión</span>
                                    <b>{{ fechaYHora(profile?.lastSessionAt) }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Launcher</span>
                                    <b>
                                        <span class="OnlineDot" :class="{ on: profile?.launcherOnline }"></span>
                                        {{ profile?.launcherOnline ? 'En línea ahora' : 'Desconectado' }}
                                    </b>
                                </div>
                                <div class="Meta">
                                    <span>Último inicio en el launcher</span>
                                    <b>{{ fechaYHora(profile?.lastLauncherAt) }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Última versión de Minecraft</span>
                                    <b>{{ profile?.lastMcVersion ?? '—' }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Versión del launcher</span>
                                    <b>{{ profile?.lastLauncherVersion ?? '—' }}</b>
                                </div>
                            </div>
                        </div>

                        <div class="Card PlayerCard">
                            <div class="PlayerHead">
                                <div class="PlayerTitles">
                                    <b>Tu jugador</b>
                                    <small>Skin y capa en 3D, tal cual se ven en el juego.</small>
                                </div>
                                <button type="button" class="GhostBtn" @click="seccion = 'apariencia'">
                                    <IconShirt stroke="2" />
                                    Cambiar skin
                                </button>
                            </div>
                            <div class="StageWrap">
                                <SkinStage
                                    :skin-url="skinVista"
                                    :cape-url="capeVista"
                                    :modelo="modeloSkin"
                                    :auto-rotate="rotAuto"
                                    :animation="animVista"
                                    :elytra="usarElytra"
                                    :alto="340"
                                />
                            </div>
                            <p class="PlayerNote">En modo online tu skin y tu capa viajan con tu identidad Yggdrasil a los servidores compatibles.</p>
                        </div>
                        </div>

                        <div class="QuickGrid" aria-label="Accesos rápidos">
                            <button type="button" class="QuickTile" @click="seccion = 'apariencia'">
                                <span class="QuickIcon"><IconShirt stroke="2" /></span>
                                <span class="QuickTxt">
                                    <b>Apariencia</b>
                                    <small>Avatar, skin, capa y vista 3D.</small>
                                </span>
                            </button>
                            <button type="button" class="QuickTile" @click="seccion = 'configuracion'">
                                <span class="QuickIcon"><IconSettings stroke="2" /></span>
                                <span class="QuickTxt">
                                    <b>Configuración</b>
                                    <small>Nombre de usuario y bio.</small>
                                </span>
                            </button>
                            <button type="button" class="QuickTile" @click="seccion = 'sesion'">
                                <span class="QuickIcon"><IconShieldCheck stroke="2" /></span>
                                <span class="QuickTxt">
                                    <b>Sesión</b>
                                    <small>Acceso web y del launcher.</small>
                                </span>
                            </button>
                        </div>
                    </section>

                    <!-- Apariencia -->
                    <section v-else-if="seccion === 'apariencia'" class="Section">
                        <div class="SectionHead">
                            <span class="Tag"><IconShirt stroke="2" /> Apariencia</span>
                            <h2>Avatar, skin y capa.</h2>
                            <p>Vista previa 3D en vivo: elegís el archivo y se actualiza al instante.</p>
                        </div>

                        <div class="Card">
                            <div class="AvatarRow">
                                <div class="Preview">
                                    <img v-if="previo" :src="previo" alt="Vista previa del avatar nuevo">
                                    <img v-else-if="profile?.avatarUrl && !avatarRoto" :src="profile.avatarUrl" alt="Tu avatar" @error="avatarRoto = true">
                                    <span v-else class="Initial">{{ inicial }}</span>
                                </div>
                                <div class="AvatarControls">
                                    <b>Avatar</b>
                                    <small>PNG, JPEG o WebP cuadrado (1:1), de 128×128 a 512×512 píxeles · máx 5 MB. Si no subís ninguno, se usa el avatar de tu skin.</small>
                                    <div class="TexturaBtns">
                                        <label class="GhostBtn" for="cuenta-avatar">Elegir imagen</label>
                                        <input id="cuenta-avatar" type="file" accept="image/png,image/jpeg,image/webp" hidden @change="elegirAvatar">
                                        <button v-if="pendiente" type="button" class="BtnPrimary small" :disabled="subiendoAvatar" @click="subirAvatarArchivo">
                                            <IconUpload stroke="2" />
                                            {{ subiendoAvatar ? 'Subiendo...' : 'Subir avatar' }}
                                        </button>
                                    </div>
                                    <small v-if="errorAvatar" class="FieldError">{{ errorAvatar }}</small>
                                    <p v-if="avisoAvatar" class="Ok inline" role="status">
                                        <IconCircleCheck stroke="2" />
                                        {{ avisoAvatar }}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div class="Card SkinCard">
                            <div class="SkinGrid">
                                <div class="StageCol">
                                    <div class="StageWrap">
                                        <SkinStage
                                            :skin-url="skinVista"
                                            :cape-url="capeVista"
                                            :modelo="modeloSkin"
                                            :auto-rotate="rotAuto"
                                            :animation="animVista"
                                            :elytra="usarElytra"
                                            :alto="320"
                                        />
                                    </div>
                                    <p class="StageHint">Vista previa en vivo: se actualiza apenas elegís el archivo.</p>
                                </div>

                                <div class="SkinControls">
                                    <div class="ControlBlock">
                                        <span class="ControlLabel">Modelo de brazos</span>
                                        <div class="ModeloBtns" role="group" aria-label="Modelo de brazos de la skin">
                                            <button
                                                type="button"
                                                class="ModeloBtn"
                                                :class="{ on: modeloSkin === 'classic' }"
                                                :aria-pressed="modeloSkin === 'classic'"
                                                @click="modeloSkin = 'classic'"
                                            >
                                                Normal <small>Steve</small>
                                            </button>
                                            <button
                                                type="button"
                                                class="ModeloBtn"
                                                :class="{ on: modeloSkin === 'slim' }"
                                                :aria-pressed="modeloSkin === 'slim'"
                                                @click="modeloSkin = 'slim'"
                                            >
                                                Slim <small>Alex</small>
                                            </button>
                                        </div>
                                        <small class="ControlHint">Slim = brazos delgados tipo Alex. Se guarda con la skin y Yggdrasil lo firma al jugar.</small>
                                    </div>

                                    <div class="ControlRow">
                                        <div class="ControlTxt">
                                            <b>Rotar automáticamente</b>
                                            <small>Gira el modelo en la vista previa.</small>
                                        </div>
                                        <button
                                            type="button"
                                            class="SwitchBtn"
                                            :class="{ on: rotAuto }"
                                            role="switch"
                                            :aria-checked="rotAuto"
                                            aria-label="Rotar automáticamente"
                                            @click="rotAuto = !rotAuto"
                                        >
                                            <span></span>
                                        </button>
                                    </div>

                                    <div class="ControlBlock">
                                        <label class="ControlLabel" for="vista-animacion">Animación</label>
                                        <select id="vista-animacion" v-model="animVista" class="AnimSelect" aria-label="Animación de la vista previa">
                                            <option v-for="anim in ANIMACIONES" :key="anim.key" :value="anim.key">
                                                {{ anim.label }}
                                            </option>
                                        </select>
                                    </div>

                                    <div class="ControlRow">
                                        <div class="ControlTxt">
                                            <b>Elytra</b>
                                            <small>Muestra la capa como elytra en la vista previa.</small>
                                        </div>
                                        <button
                                            type="button"
                                            class="SwitchBtn"
                                            :class="{ on: usarElytra }"
                                            role="switch"
                                            :aria-checked="usarElytra"
                                            aria-label="Mostrar elytra"
                                            @click="usarElytra = !usarElytra"
                                        >
                                            <span></span>
                                        </button>
                                    </div>

                                    <div class="UploadRows">
                                        <div class="TexturaRow compact">
                                            <div class="TexturaTxt">
                                                <b>Skin de Minecraft</b>
                                                <small>PNG ≤1 MB · se sube como <code>Skin.png</code> con el modelo elegido.</small>
                                            </div>
                                            <div class="TexturaBtns">
                                                <label class="GhostBtn" for="cuenta-skin">Elegir skin</label>
                                                <input id="cuenta-skin" type="file" accept="image/png" hidden @change="elegirSkin">
                                                <button v-if="pendienteSkin" type="button" class="BtnPrimary small" :disabled="subiendoSkin" @click="subirSkinArchivo">
                                                    <IconUpload stroke="2" />
                                                    {{ subiendoSkin ? 'Subiendo...' : 'Subir skin' }}
                                                </button>
                                            </div>
                                            <small v-if="errorSkin" class="FieldError">{{ errorSkin }}</small>
                                            <p v-if="avisoSkin" class="Ok inline" role="status">
                                                <IconCircleCheck stroke="2" />
                                                {{ avisoSkin }}
                                            </p>
                                        </div>

                                        <div class="TexturaRow compact">
                                            <div class="TexturaTxt">
                                                <b>Capa</b>
                                                <small>PNG ≤1 MB · se sube como <code>Cape.png</code>, siempre.</small>
                                            </div>
                                            <div class="TexturaBtns">
                                                <label class="GhostBtn" for="cuenta-cape">Elegir capa</label>
                                                <input id="cuenta-cape" type="file" accept="image/png" hidden @change="elegirCapa">
                                                <button v-if="pendienteCape" type="button" class="BtnPrimary small" :disabled="subiendoCape" @click="subirCapaArchivo">
                                                    <IconUpload stroke="2" />
                                                    {{ subiendoCape ? 'Subiendo...' : 'Subir capa' }}
                                                </button>
                                            </div>
                                            <small v-if="errorCape" class="FieldError">{{ errorCape }}</small>
                                            <p v-if="avisoCape" class="Ok inline" role="status">
                                                <IconCircleCheck stroke="2" />
                                                {{ avisoCape }}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- Configuración -->
                    <section v-else-if="seccion === 'configuracion'" class="Section">
                        <div class="SectionHead">
                            <span class="Tag"><IconSettings stroke="2" /> Configuración</span>
                            <h2>Nombre y descripción.</h2>
                            <p>Tu nombre de usuario y tu bio. El guardado es al confirmar.</p>
                        </div>
                        <div class="Card">
                            <form class="Form" @submit.prevent="guardar" novalidate>
                                <div class="Field">
                                    <label for="cuenta-user">Nombre de usuario</label>
                                    <div class="InputRow" :class="{ error: !!errorUsername }">
                                        <IconUser stroke="2" />
                                        <input
                                            id="cuenta-user"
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

                                <p v-if="cambiaUsername" class="Warn" role="status">
                                    <IconAlertCircle stroke="2" />
                                    Ojo: al cambiar tu nombre de usuario también cambia tu UUID de Minecraft, porque se deriva del nombre.
                                </p>

                                <div class="Field">
                                    <label for="cuenta-bio">Descripción</label>
                                    <textarea
                                        id="cuenta-bio"
                                        v-model="bio"
                                        rows="3"
                                        maxlength="250"
                                        placeholder="Contanos algo sobre vos..."
                                        :aria-invalid="!!errorBio"
                                        @input="errorBio = ''"
                                    ></textarea>
                                    <small v-if="errorBio" class="FieldError">{{ errorBio }}</small>
                                    <small v-else class="Hint">{{ bioLongitud }} / 250 · vacía la borra</small>
                                </div>

                                <p v-if="errorGeneral" class="FormError" role="alert">
                                    <IconAlertCircle stroke="2" />
                                    {{ errorGeneral }}
                                </p>
                                <p v-if="aviso" class="Ok" role="status">
                                    <IconCircleCheck stroke="2" />
                                    {{ aviso }}
                                </p>

                                <div v-if="hayCambios" class="Actions">
                                    <button type="submit" class="BtnPrimary" :disabled="guardando">
                                        <IconCheck stroke="2" />
                                        {{ guardando ? 'Guardando...' : 'Guardar cambios' }}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </section>

                    <!-- Sesión -->
                    <section v-else-if="seccion === 'sesion'" class="Section">
                        <div class="SectionHead">
                            <span class="Tag"><IconShieldCheck stroke="2" /> Sesión</span>
                            <h2>Tu acceso y tu cuenta.</h2>
                            <p>Sesiones web y del launcher, y cómo sale todo de tu cuenta.</p>
                        </div>
                        <div class="Card">
                            <div class="MetaGrid">
                                <div class="Meta">
                                    <span>Correo</span>
                                    <div class="MetaVal">
                                        <b>{{ emailTexto }}</b>
                                        <button v-if="profile?.email" type="button" class="EyeBtn" :aria-label="emailVisible ? 'Ocultar correo' : 'Mostrar correo'" :title="emailVisible ? 'Ocultar (se oculta solo)' : 'Mostrar 15 segundos'" @click="alternarEmail">
                                            <component :is="emailVisible ? IconEyeOff : IconEye" stroke="2" />
                                        </button>
                                    </div>
                                </div>
                                <div class="Meta">
                                    <span>Nombre de usuario</span>
                                    <b>{{ profile?.username ? `@${profile.username}` : '—' }}</b>
                                </div>
                                <div class="Meta">
                                    <span>UUID de cuenta</span>
                                    <b class="Mono">{{ profile?.id ?? '—' }}</b>
                                </div>
                                <div class="Meta">
                                    <span>UUID de Minecraft</span>
                                    <b class="Mono">{{ profile?.mcUuid ?? '—' }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Miembro desde</span>
                                    <b>{{ fechaCorta(profile?.createdAt) }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Última sesión (web)</span>
                                    <b>{{ fechaYHora(profile?.lastSessionAt) }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Último inicio en el launcher</span>
                                    <b>{{ fechaYHora(profile?.lastLauncherAt) }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Última versión de Minecraft jugada</span>
                                    <b>{{ profile?.lastMcVersion ?? '—' }}</b>
                                </div>
                                <div class="Meta">
                                    <span>Última versión del launcher</span>
                                    <b>{{ profile?.lastLauncherVersion ?? '—' }}</b>
                                </div>
                            </div>
                            <div class="LauncherCard">
                                <div class="LauncherTxt">
                                    <b>Sesión del launcher</b>
                                    <small>
                                        {{ profile?.launcherOnline ? 'En línea ahora mismo.' : 'Desconectada.' }}
                                        <template v-if="profile?.lastLauncherAt"> Último inicio: {{ fechaYHora(profile.lastLauncherAt) }}.</template>
                                    </small>
                                    <p v-if="avisoLauncher" class="Ok inline" role="status">
                                        <IconCircleCheck stroke="2" />
                                        {{ avisoLauncher }}
                                    </p>
                                </div>
                                <button v-if="profile?.launcherOnline" type="button" class="GhostBtn danger" :disabled="revocando" @click="revocarLauncher">
                                    <IconLogout stroke="2" />
                                    {{ revocando ? 'Cerrando...' : 'Cerrar sesión del launcher' }}
                                </button>
                            </div>
                            <p class="Nota">
                                El correo y la contraseña no se cambian desde la web. Si necesitás cambiarlos o perdiste
                                el acceso a tu cuenta, abrí un ticket en el Discord oficial y el equipo lo hace por vos.
                            </p>
                            <div class="TexturaBtns">
                                <a class="GhostBtn" :href="DISCORD_URL" target="_blank" rel="noopener">
                                    <IconBrandDiscord stroke="2" />
                                    Abrir un ticket en Discord
                                </a>
                                <button type="button" class="GhostBtn danger" :disabled="saliendo" @click="salir">
                                    <IconLogout stroke="2" />
                                    {{ saliendo ? 'Saliendo...' : 'Cerrar sesión' }}
                                </button>
                            </div>
                        </div>
                    </section>
                </template>
            </main>
        </div>
    </div>
</template>

<style scoped lang="scss">
@use '../../Home/Styles/Home' as *;

.Dashboard{
    position: relative;
    background: #000;
    padding: 8rem 1.5rem 4rem 1.5rem;
    overflow: clip;
    .Shell{
        position: relative;
        z-index: 1;
        width: min(100%, 78rem);
        margin-inline: auto;
        display: grid;
        grid-template-columns: 17rem minmax(0, 1fr);
        gap: 1.5rem;
        align-items: start;
    }
    .Side{
        position: sticky;
        top: 6.5rem;
        display: flex;
        flex-direction: column;
        gap: 1rem;
        padding: 1.1rem;
        border-radius: 1rem;
        border: 1px solid #ffffff14;
        background: #070708;
        .SideUser{
            display: flex;
            align-items: center;
            gap: .7rem;
            min-width: 0;
            padding-bottom: 1rem;
            border-bottom: 1px solid #ffffff10;
        }
        .SideAvatar{
            display: flex;
            justify-content: center;
            align-items: center;
            flex-shrink: 0;
            width: 2.6rem;
            height: 2.6rem;
            border-radius: 99rem;
            overflow: hidden;
            border: 1px solid #ffffff25;
            background: #ffffff10;
            img{
                width: 100%;
                height: 100%;
                object-fit: cover;
            }
            i{
                font-style: normal;
                font-family: 'Lexend';
                font-size: 1rem;
                font-weight: 700;
                opacity: .85;
            }
        }
        .SideUserTxt{
            display: flex;
            flex-direction: column;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .85rem;
                font-weight: 600;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            small{
                font-size: .68rem;
                color: #ffffff73;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
        }
        .Nav{
            display: flex;
            flex-direction: column;
            gap: .25rem;
        }
        .NavBtn{
            display: flex;
            align-items: center;
            gap: .6rem;
            width: 100%;
            padding: .62rem .85rem;
            border-radius: 99rem;
            border: 0;
            background: transparent;
            color: #ffffffa6;
            font-size: .82rem;
            font-weight: 600;
            font-family: 'Lexend';
            text-align: left;
            cursor: pointer;
            transition: background 150ms, color 150ms;
            svg{
                width: 1.05rem;
                height: 1.05rem;
                flex-shrink: 0;
            }
            &:hover:not(:disabled){
                background: #ffffff0d;
                color: #fff;
            }
            &.active{
                background: #fff;
                color: #000;
            }
            &.danger{
                color: #ffb3b3;
                border-top: 1px solid #ffffff10;
                border-radius: 99rem;
                margin-top: .4rem;
                padding-top: .9rem;
                &:hover:not(:disabled){
                    background: #ff6b6b14;
                    color: #ffb3b3;
                }
            }
            &:disabled{
                opacity: .5;
                cursor: wait;
            }
        }
    }
    .Main{
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 1.1rem;
    }
    .Section{
        display: flex;
        flex-direction: column;
        gap: 1.1rem;
    }
    .SectionHead{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .55rem;
        .Tag{
            @include etiqueta;
        }
        h2{
            margin: 0;
            font-family: 'Lexend';
            font-size: clamp(1.6rem, 3vw, 2.1rem);
            font-weight: 700;
            line-height: 1.08;
            letter-spacing: -.03em;
        }
        p{
            margin: 0;
            font-size: .85rem;
            line-height: 1.6;
            color: #ffffff73;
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
    .ResumenGrid{
        display: grid;
        grid-template-columns: minmax(0, 1.3fr) minmax(0, .9fr);
        gap: 1.1rem;
        align-items: stretch;
    }
    .OnlineDot{
        display: inline-block;
        width: .5rem;
        height: .5rem;
        margin-right: .35rem;
        border-radius: 99rem;
        background: #ffffff40;
        vertical-align: middle;
        &.on{
            background: #7ee787;
            box-shadow: 0 0 8px #7ee78780;
        }
    }
    .QuickGrid{
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: .85rem;
    }
    .QuickTile{
        display: flex;
        align-items: center;
        gap: .75rem;
        padding: 1rem 1.1rem;
        border: 1px solid #ffffff14;
        border-radius: .9rem;
        background: #070708;
        color: #fff;
        font-family: inherit;
        text-align: left;
        cursor: pointer;
        transition: background 150ms, border-color 150ms, transform 150ms;
        &:hover{
            background: #ffffff08;
            border-color: #ffffff22;
            transform: translateY(-2px);
        }
        &:focus-visible{
            outline: 2px solid #ffffff80;
            outline-offset: 2px;
        }
        .QuickIcon{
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
        .QuickTxt{
            display: flex;
            flex-direction: column;
            gap: .15rem;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .88rem;
                font-weight: 600;
            }
            small{
                font-size: .72rem;
                line-height: 1.5;
                color: #ffffff66;
            }
        }
    }
    .PlayerCard{
        gap: 1rem;
        .PlayerHead{
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: .8rem;
            flex-wrap: wrap;
            .PlayerTitles{
                display: flex;
                flex-direction: column;
                gap: .2rem;
                b{
                    font-family: 'Lexend';
                    font-size: .92rem;
                    font-weight: 600;
                }
                small{
                    font-size: .72rem;
                    line-height: 1.5;
                    color: #ffffff66;
                }
            }
        }
        .PlayerNote{
            margin: 0;
            font-size: .74rem;
            line-height: 1.6;
            color: #ffffff66;
        }
    }
    .State{
        margin: 0;
        text-align: center;
        font-size: .85rem;
        color: #ffffff73;
    }
    .BloqueError{
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: .8rem;
    }
    .ResumenTop{
        display: flex;
        align-items: center;
        gap: 1.1rem;
        .ResumenTxt{
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: .5rem;
            min-width: 0;
            h3{
                margin: 0;
                font-family: 'Lexend';
                font-size: 1.25rem;
                font-weight: 650;
                overflow-wrap: anywhere;
            }
            .BioTxt{
                margin: 0;
                font-size: .85rem;
                line-height: 1.6;
                color: #ffffff9e;
                overflow-wrap: anywhere;
            }
            .ResumenBtns{
                display: flex;
                flex-wrap: wrap;
                gap: .5rem;
                margin-top: .2rem;
            }
        }
    }
    .Preview{
        display: flex;
        justify-content: center;
        align-items: center;
        flex-shrink: 0;
        width: 5.5rem;
        height: 5.5rem;
        border-radius: 99rem;
        overflow: hidden;
        border: 1px solid #ffffff25;
        background: #ffffff10;
        &.big{
            width: 4.5rem;
            height: 4.5rem;
        }
        img{
            width: 100%;
            height: 100%;
            object-fit: cover;
        }
        .Initial{
            font-family: 'Lexend';
            font-size: 2rem;
            font-weight: 700;
            opacity: .8;
        }
    }
    .AvatarRow{
        display: flex;
        align-items: center;
        gap: 1.1rem;
        .AvatarControls{
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: .5rem;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .85rem;
            }
            small{
                font-size: .72rem;
                line-height: 1.55;
                color: #ffffff73;
            }
        }
    }
    .TexturaBtns{
        display: flex;
        flex-wrap: wrap;
        gap: .5rem;
    }
    .StageWrap{
        border: 1px solid #ffffff10;
        border-radius: .9rem;
        background: radial-gradient(ellipse 65% 60% at 50% 42%, #ffffff12, transparent 72%), #050506;
        overflow: hidden;
    }
    .TexturaRow{
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .55rem;
        padding-top: 1.1rem;
        border-top: 1px solid #ffffff10;
        .TexturaTxt{
            display: flex;
            flex-direction: column;
            gap: .2rem;
            b{
                font-family: 'Lexend';
                font-size: .85rem;
            }
            small{
                font-size: .72rem;
                line-height: 1.55;
                color: #ffffff73;
            }
        }
    }
    .SkinGrid{
        display: grid;
        grid-template-columns: minmax(260px, 330px) minmax(0, 1fr);
        gap: 1.2rem;
        align-items: start;
    }
    .StageCol{
        min-width: 0;
        .StageHint{
            margin: .55rem 0 0 0;
            font-size: .7rem;
            line-height: 1.55;
            text-align: center;
            color: #ffffff59;
        }
    }
    .SkinControls{
        display: flex;
        flex-direction: column;
        gap: 1rem;
        min-width: 0;
    }
    .ControlBlock{
        display: flex;
        flex-direction: column;
        gap: .5rem;
        .ControlLabel{
            font-family: 'Lexend';
            font-size: .68rem;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: .08em;
            color: #ffffff8a;
        }
        .ControlHint{
            font-size: .7rem;
            line-height: 1.55;
            color: #ffffff59;
        }
    }
    .ModeloBtns{
        display: flex;
        gap: .5rem;
    }
    .ModeloBtn{
        flex: 1;
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: .4rem;
        padding: .62rem .9rem;
        border-radius: 99rem;
        border: 1px solid #ffffff22;
        background: #ffffff06;
        color: #fff;
        font-family: inherit;
        font-size: .82rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 150ms, color 150ms, border-color 150ms;
        small{
            font-size: .66rem;
            font-weight: 500;
            color: #ffffff66;
        }
        &:hover{
            background: #ffffff10;
        }
        &.on{
            background: #fff;
            border-color: #fff;
            color: #000;
            small{
                color: #00000080;
            }
        }
        &:focus-visible{
            outline: 2px solid #ffffff80;
            outline-offset: 2px;
        }
    }
    .ControlRow{
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: .8rem .9rem;
        border: 1px solid #ffffff12;
        border-radius: .8rem;
        background: #ffffff04;
        .ControlTxt{
            display: flex;
            flex-direction: column;
            gap: .15rem;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .84rem;
                font-weight: 600;
            }
            small{
                font-size: .7rem;
                line-height: 1.5;
                color: #ffffff66;
            }
        }
    }
    .SwitchBtn{
        position: relative;
        flex-shrink: 0;
        width: 2.7rem;
        height: 1.5rem;
        padding: 0;
        border-radius: 99rem;
        border: 1px solid #ffffff2b;
        background: #ffffff12;
        cursor: pointer;
        transition: background 150ms, border-color 150ms;
        span{
            position: absolute;
            left: .18rem;
            top: 50%;
            width: 1.08rem;
            height: 1.08rem;
            border-radius: 99rem;
            background: #fff;
            transform: translateY(-50%);
            transition: transform 180ms ease, background 150ms;
        }
        &.on{
            background: #fff;
            border-color: #fff;
            span{
                background: #000;
                transform: translate(1.22rem, -50%);
            }
        }
        &:focus-visible{
            outline: 2px solid #ffffff80;
            outline-offset: 2px;
        }
    }
    .AnimSelect{
        width: 100%;
        padding: .62rem .85rem;
        border-radius: .7rem;
        border: 1px solid #ffffff22;
        background: #ffffff08;
        color: #fff;
        font-family: inherit;
        font-size: .82rem;
        font-weight: 600;
        cursor: pointer;
        color-scheme: dark;
        transition: border-color 150ms, background 150ms;
        &:hover{
            background: #ffffff0d;
        }
        &:focus-visible{
            outline: 2px solid #ffffff80;
            outline-offset: 2px;
        }
    }
    .UploadRows{
        display: flex;
        flex-direction: column;
        gap: 1rem;
        padding-top: 1rem;
        border-top: 1px solid #ffffff10;
        .TexturaRow.compact{
            border-top: 0;
            padding-top: 0;
            code{
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: .68rem;
                color: #ffffffa8;
            }
        }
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
                padding: .15rem .85rem;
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
            }
            textarea{
                width: 100%;
                padding: .7rem .85rem;
                border-radius: .65rem;
                border: 1px solid #ffffff20;
                background: #00000066;
                color: #fff;
                font-size: .88rem;
                font-family: inherit;
                line-height: 1.55;
                outline: none;
                resize: vertical;
                min-height: 4.5rem;
                transition: border-color 150ms, box-shadow 150ms;
                &::placeholder{
                    color: #ffffff45;
                }
                &:focus{
                    border-color: #ffffff60;
                    box-shadow: 0 0 0 4px #ffffff0d;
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
        .Actions{
            display: flex;
            justify-content: flex-start;
            align-items: center;
            gap: .6rem;
        }
    }
    .MetaGrid{
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: .6rem;
        .Meta{
            display: flex;
            flex-direction: column;
            gap: .2rem;
            min-width: 0;
            padding: .7rem .8rem;
            border-radius: .65rem;
            border: 1px solid #ffffff14;
            background: #ffffff04;
            span{
                font-size: .65rem;
                text-transform: uppercase;
                letter-spacing: .08em;
                color: #ffffff73;
            }
            b{
                font-size: .8rem;
                font-weight: 600;
                overflow-wrap: anywhere;
                &.Mono{
                    font-family: monospace;
                    font-size: .68rem;
                    font-weight: 400;
                }
            }
        }
    }
    .MetaVal{
        display: flex;
        align-items: center;
        gap: .45rem;
        min-width: 0;
        b{
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }
    .EyeBtn{
        display: flex;
        justify-content: center;
        align-items: center;
        flex-shrink: 0;
        width: 1.9rem;
        height: 1.9rem;
        padding: 0;
        border-radius: .5rem;
        border: 1px solid transparent;
        background: transparent;
        color: #ffffffa6;
        cursor: pointer;
        transition: background 150ms, color 150ms;
        svg{
            width: 1rem;
            height: 1rem;
        }
        &:hover{
            background: #ffffff0d;
            color: #fff;
        }
    }
    .LauncherCard{
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        padding: 1rem 1.1rem;
        border-radius: .9rem;
        border: 1px solid #ffffff14;
        background: #ffffff04;
        .LauncherTxt{
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: .3rem;
            min-width: 0;
            b{
                font-family: 'Lexend';
                font-size: .85rem;
            }
            small{
                font-size: .75rem;
                line-height: 1.55;
                color: #ffffff73;
            }
        }
    }
    .Nota{
        margin: 0;
        font-size: .8rem;
        line-height: 1.6;
        color: #ffffff73;
    }
    .Warn{
        display: flex;
        align-items: center;
        gap: .5rem;
        margin: 0;
        padding: .65rem .85rem;
        border-radius: .65rem;
        border: 1px solid #ffd47945;
        background: #ffd47914;
        font-size: .8rem;
        line-height: 1.5;
        svg{
            flex-shrink: 0;
            width: 1.1rem;
            height: 1.1rem;
            color: #ffd479;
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
    .Ok{
        display: flex;
        align-items: center;
        gap: .5rem;
        margin: 0;
        padding: .65rem .85rem;
        border-radius: .65rem;
        border: 1px solid #9dffb045;
        background: #9dffb014;
        font-size: .8rem;
        line-height: 1.5;
        color: #9dffb0;
        &.inline{
            padding: 0;
            border: 0;
            background: transparent;
        }
        svg{
            flex-shrink: 0;
            width: 1.1rem;
            height: 1.1rem;
        }
    }
    .GhostBtn{
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: .4rem;
        padding: .55rem 1rem;
        border-radius: 99rem;
        border: 1px solid #ffffff25;
        background: #ffffff08;
        color: #fff;
        font-size: .78rem;
        font-weight: 600;
        font-family: inherit;
        text-decoration: none;
        cursor: pointer;
        transition: background 150ms, opacity 150ms;
        svg{
            width: 1rem;
            height: 1rem;
        }
        &:hover:not(:disabled){
            background: #ffffff14;
        }
        &:disabled{
            opacity: .5;
            cursor: wait;
        }
        &.danger{
            border-color: #ff9d9d45;
            color: #ffb3b3;
            &:hover:not(:disabled){
                background: #ff6b6b1c;
            }
        }
    }
    .BtnPrimary{
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: .45rem;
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
        &.small{
            padding: .55rem 1rem;
            font-size: .78rem;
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
}
@media (max-width: 900px){
    .Dashboard{
        .ResumenGrid{
            grid-template-columns: 1fr;
        }
        .SkinGrid{
            grid-template-columns: 1fr;
        }
        .StageCol{
            width: 100%;
            max-width: 340px;
            margin-inline: auto;
        }
        .Shell{
            grid-template-columns: minmax(0, 1fr);
        }
        .Side{
            position: static;
            .Nav{
                flex-direction: row;
                overflow-x: auto;
                overflow-y: hidden;
                -webkit-overflow-scrolling: touch;
                padding-bottom: .2rem;
            }
            .NavBtn{
                flex: 0 0 auto;
                width: auto;
                white-space: nowrap;
                &.active{
                    box-shadow: none;
                    background: #fff;
                    color: #000;
                }
                &.danger{
                    margin-top: 0;
                    padding-top: .6rem;
                    border-top: 0;
                    border-radius: .55rem;
                }
            }
        }
    }
}
@media (max-width: 600px){
    .Dashboard{
        padding: 6.5rem 1rem 2.5rem 1rem;
        .QuickGrid{
            grid-template-columns: 1fr;
        }
        .Card{
            padding: 1.1rem;
        }
        .ResumenTop{
            flex-direction: column;
            align-items: flex-start;
        }
        .AvatarRow{
            flex-direction: column;
            align-items: flex-start;
        }
        .Form{
            .MetaGrid{
                grid-template-columns: minmax(0, 1fr);
            }
            .Actions{
                .BtnPrimary{
                    width: 100%;
                    min-height: 2.75rem;
                }
            }
        }
        .MetaGrid{
            grid-template-columns: minmax(0, 1fr);
        }
    }
}
@media (prefers-reduced-motion: reduce){
    .Dashboard{
        .BtnPrimary:hover:not(:disabled){
            transform: none;
        }
    }
}
</style>
