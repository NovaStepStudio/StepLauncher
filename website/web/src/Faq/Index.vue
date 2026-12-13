<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, provide, reactive, ref } from 'vue';
import { IconArrowUp, IconBrandGithub, IconLifebuoy, IconSearch, IconX } from '@tabler/icons-vue';
import FaqGroup from '@/Faq/Components/FaqGroup.vue';
import FaqItem from '@/Faq/Components/FaqItem.vue';
import ReporteSeguridad from '@/Faq/Components/ReporteSeguridad.vue';
import { ANALISIS_TRIAGE, ANALISIS_VIRUSTOTAL, CAPTURA_SMARTSCREEN } from '@/Faq/reportes';
import { FAQ_KEY, metaDelGrupo, visiblesDelGrupo, type FaqContexto } from '@/Faq/faq';

// Las preguntas están abajo en la plantilla: cada <FaqItem> se registra
// solo y entra al buscador, al índice y a los conteos sin más trámite.
const consulta = ref('');
const ctx: FaqContexto = {
    consulta,
    grupos: reactive(new Map<string, string>()),
    items: reactive(new Map<symbol, { grupo: string; texto: string }>()),
};
provide(FAQ_KEY, ctx);

const listaGrupos = computed(() => [...ctx.grupos.entries()]);
const buscando = computed(() => consulta.value.trim() !== '');

// Último análisis de Triage del instalador de Windows (puede no haber
// ninguno si las capturas todavía no se mapearon en `reportes.ts`).
const triage = computed(() => ANALISIS_TRIAGE[0]);

// Último análisis público de VirusTotal del instalador de Windows.
const virustotal = computed(() => ANALISIS_VIRUSTOTAL[0]);
const totalVisibles = computed(() => {
    const q = consulta.value.trim().toLowerCase();
    if (q === '') return ctx.items.size;
    let n = 0;
    for (const item of ctx.items.values()) {
        if (item.texto.includes(q)) n++;
    }
    return n;
});

function conteo(id: string): number {
    return visiblesDelGrupo(ctx, id);
}

function limpiar() {
    consulta.value = '';
}

// Atajos de búsqueda: completan el buscador y bajan a las respuestas.
const sugerencias = ['mods', 'java', 'android', 'virus', 'actualizar', 'yggdrasil'];

function elegir(s: string) {
    consulta.value = s;
    nextTick(() => {
        document.getElementById('faq-respuestas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
}

// Baja suave a un tema sin tocar la URL (nada de #hash en la barra).
function irAGrupo(id: string) {
    document.getElementById(`grupo-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Vuelve al inicio del FAQ sin tocar la URL.
function volverArriba() {
    document.getElementById('faq-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Scrollspy: resalta en el índice el tema que el usuario está mirando.
const activo = ref('');
let observador: IntersectionObserver | null = null;

onMounted(() => {
    nextTick(() => {
        observador = new IntersectionObserver(
            (entradas) => {
                for (const e of entradas) {
                    if (e.isIntersecting) activo.value = e.target.id.replace(/^grupo-/, '');
                }
            },
            { rootMargin: '-20% 0px -70% 0px' },
        );
        for (const id of ctx.grupos.keys()) {
            const el = document.getElementById(`grupo-${id}`);
            if (el) observador.observe(el);
        }
    });
});

onUnmounted(() => observador?.disconnect());
</script>

<template>
    <div class="Faq" id="faq-top">
        <div class="Top">
            <div class="Intro sl-enter">
                <p class="Ruta">
                    <IconLifebuoy stroke="2" />
                    <span>Centro de ayuda</span>
                    <i></i>
                    <span class="Aqui">Preguntas frecuentes</span>
                </p>
                <h1>Preguntas frecuentes</h1>
                <p class="Bajada">Respuestas directas sobre el launcher, las descargas oficiales, los mods y las cuentas con Yggdrasil. Buscá por palabra o explorá por tema.</p>
                <label class="Search">
                    <IconSearch stroke="2" />
                    <input v-model="consulta" type="search" placeholder="Buscar: probá con «mods», «virus» o «java»…" aria-label="Buscar en el FAQ">
                    <button v-if="buscando" class="Clear" type="button" aria-label="Limpiar búsqueda" @click="limpiar">
                        <IconX stroke="2" />
                    </button>
                    <span class="Kbd">{{ buscando ? `${totalVisibles}` : `${ctx.items.size}` }}</span>
                </label>
                <div class="Sugerencias">
                    <span>Popular:</span>
                    <button v-for="s in sugerencias" :key="s" type="button" class="Chip" @click="elegir(s)">
                        {{ s }}
                    </button>
                </div>
                <p class="Meta">{{ ctx.items.size }} {{ ctx.items.size === 1 ? 'respuesta' : 'respuestas' }} · {{ ctx.grupos.size }} temas · en español</p>
            </div>
            <nav class="Temas sl-enter" style="--sl-delay: .12s" aria-label="Temas">
                <a
                    v-for="[id, titulo] in listaGrupos"
                    :key="id"
                    class="Tema"
                    :href="`#grupo-${id}`"
                    @click.prevent="irAGrupo(id)"
                >
                    <span class="TemaTop">
                        <span class="TemaIcon"><component :is="metaDelGrupo(id).icono" stroke="2" /></span>
                        <i>{{ conteo(id) }}</i>
                    </span>
                    <b>{{ titulo }}</b>
                    <small>{{ metaDelGrupo(id).descripcion }}</small>
                </a>
            </nav>
        </div>
        <div class="Cuerpo" id="faq-respuestas">
            <aside v-if="!buscando" class="Side" aria-label="En esta página">
                <b>En esta página</b>
                <a
                    v-for="[id, titulo] in listaGrupos"
                    :key="id"
                    :href="`#grupo-${id}`"
                    :class="{ active: activo === id }"
                    @click.prevent="irAGrupo(id)"
                >
                    <span class="Dot"></span>
                    {{ titulo }}
                    <i>{{ conteo(id) }}</i>
                </a>
            </aside>
            <div class="Main">
                <p v-if="buscando" class="ResultCount">
                    {{ totalVisibles }} {{ totalVisibles === 1 ? 'resultado' : 'resultados' }} para "{{ consulta }}"
                    <button type="button" class="LinkBtn" @click="limpiar">limpiar</button>
                </p>
                <template v-if="!buscando || totalVisibles > 0">
                    <FaqGroup id="general" titulo="General">
                        <FaqItem pregunta="¿Qué es StepLauncher?">
                            <p>StepLauncher es un launcher gratuito y de código abierto para Minecraft: Java Edition, desarrollado por NovaStepStudio. Reúne en una sola app de escritorio todo lo que necesitás para jugar: descarga y ejecución del juego desde fuentes oficiales, instancias con su versión y su Java, modloaders (Forge, Fabric, Quilt y NeoForge), mods de Modrinth, cuentas con Yggdrasil público, música y personalización total.</p>
                            <p>Lo acompañan esta web (descargas y tu panel de cuenta; las notas de cada versión viven en los releases de GitHub) y una API de cuentas y comunidad. Todo el código es abierto bajo licencia GPL-3.0 y el proyecto está en beta, en desarrollo activo. Es independiente: no está afiliado a Mojang Studios ni a Microsoft. Conocé más en <RouterLink to="/about">Acerca de</RouterLink>.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿StepLauncher tiene algún costo económico?">
                            <p>No: es gratis para siempre, sin compras, suscripciones ni funciones bloqueadas. Lo único que necesitás por tu cuenta es el derecho a jugar Minecraft según las políticas de Mojang y Microsoft: StepLauncher no vende el juego ni otorga licencias.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿StepLauncher es seguro? ¿Está libre de virus?">
                            <p>Sí. El código es abierto y auditable por cualquiera, y cada versión se publica en el <a href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">GitHub oficial</a>. No incluye malware, mineros, adware ni programas extra: lo que descargás es solo el launcher.</p>
                            <p>Dos consejos para estar tranquilo: descargalo siempre desde esta web o desde el GitHub oficial, nunca desde enlaces de terceros; y recordá que está en beta, así que puede tener errores. Tus mundos y configuraciones viven en tu computadora: hacé copias de seguridad.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿En qué sistemas funciona?">
                            <p>En Windows, Linux y macOS: la misma app, con descargas separadas en <RouterLink to="/download">Descarga</RouterLink>. La versión para <b>Android 15 o superior</b> está en desarrollo activo: el APK (~57 MB) se publicará en GitHub con la 2.7 y puede tener errores. Todo el detalle está en <RouterLink to="/docs/movil-vs-escritorio">Móvil vs. escritorio</RouterLink>.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Cómo se actualiza StepLauncher?">
                            <p>Manual, cuando vos decidís: la copia que instalaste queda en tu PC hasta que bajes una versión nueva desde esta web o GitHub y la instales encima. El launcher puede avisar que salió un release, pero nunca se actualiza solo por detrás. Tus instancias y mundos se conservan.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Cuánto espacio y RAM necesito?">
                            <p>El launcher es liviano: entre <b>1 y 1,5 GB de RAM</b> para que respire cómodo y unos <b>~20 MB</b> de espacio en escritorio (el APK móvil pesa ~57 MB). Arquitectura 64 bits en todas las plataformas. La RAM del juego la elegís por instancia en Ajustes > Juego.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Por qué elegir StepLauncher sobre otros launchers?">
                            <ul>
                                <li><b>Liviano y rápido:</b> backend en Go con app de escritorio nativa, sin el peso de Electron.</li>
                                <li><b>Todo integrado:</b> versiones, modloaders, instancias, mods de Modrinth, música y personalización en una sola app.</li>
                                <li><b>Cuentas con Yggdrasil público:</b> tu cuenta es tu identidad en el juego y cualquier servidor puede aceptarla, además de poder sumar servidores externos.</li>
                                <li><b>En tu idioma:</b> interfaz y errores explicados en español, sin códigos crípticos.</li>
                                <li><b>Código abierto:</b> auditable por cualquiera bajo licencia GPL-3.0.</li>
                            </ul>
                        </FaqItem>
                        <FaqItem pregunta="¿Qué características diferencian a StepLauncher?">
                            <p>La combinación de todo en un solo lugar: música de fondo en bucle mientras navegás el menú, personalización total con vista previa en vivo, servicio propio de autenticación Yggdrasil abierto a cualquier servidor, panel web con skins y capas en 3D, amigos y notificaciones, historial de errores explicado en español, e instancias que se pueden clonar, verificar y respaldar.</p>
                        </FaqItem>
                    </FaqGroup>
                    <FaqGroup id="seguridad" titulo="Seguridad y antivirus">
                        <FaqItem pregunta="¿StepLauncher tiene virus?">
                            <p>No. StepLauncher no tiene virus: es gratis, de código abierto bajo licencia GPL-3.0 y cualquiera puede ver el código para comprobar su comportamiento, desde cómo descarga el juego hasta cómo guarda tus datos. Cada versión se publica en el <a href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">GitHub oficial</a>, sin instaladores de terceros ni programas extra.</p>
                            <p>Como evidencia, el instalador de Windows (v2.5.0) se analizó con Triage, el sandbox de Recorded Future: puntaje 3/10 en análisis estático, donde la única observación es la falta de firma digital (Unsigned PE, ver la pregunta de SmartScreen). No se detectó configuración maliciosa ni firmas de malware.</p>
                            <ReporteSeguridad
                                v-if="triage"
                                :captura="triage.captura"
                                alt="Análisis de StepLauncher en Triage con puntaje 3 sobre 10"
                                :veredicto="`Triage: ${triage.puntaje} — ${triage.veredicto}`"
                                :pie="`${triage.archivo} · analizado el ${triage.fecha}`"
                                :url="triage.reporte"
                                url-texto="Ver el reporte completo en Triage"
                            />
                            <p>El instalador también tiene un análisis público en VirusTotal con 2 detecciones heurísticas: lo explicamos punto por punto en la pregunta "¿Qué significan las detecciones de VirusTotal?" de este mismo tema.</p>
                            <p>Igual que siempre: descargalo solo desde esta web o desde el GitHub oficial, y si querés verificar el archivo, cada release trae su <b>CHECKSUMS-SHA256.txt</b> con las huellas de cada instalador.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Por qué Windows dice que es un programa malicioso si no lo es?">
                            <p>Es un falso positivo del SmartScreen de Microsoft Defender, y no significa que haya un virus. El aviso puede aparecer cuando un archivo no tiene firma digital reconocida o todavía tiene poca reputación de descarga: en nuestro caso se combinan ambas situaciones por ser un proyecto joven.</p>
                            <ul>
                                <li><b>Sin firma digital:</b> el launcher todavía no tiene un certificado de firma de código (la licencia de distribución Authenticode que identifica al editor). Firmar cuesta dinero y exige validar la identidad del proyecto, así que Windows muestra "Editor desconocido". El análisis de Triage lo confirma: la única marca es justamente esa falta de firma.</li>
                                <li><b>Sin reputación todavía:</b> los avisos por reputación pueden disminuir a medida que más personas descargan y usan un programa. StepLauncher está en beta y creciendo: con el tiempo, una mayor reputación puede reducir este tipo de advertencias.</li>
                            </ul>
                            <ReporteSeguridad
                                :captura="CAPTURA_SMARTSCREEN"
                                alt="Aviso de SmartScreen de Microsoft Defender al abrir el instalador de StepLauncher"
                                veredicto="Falso positivo de SmartScreen: editor desconocido por falta de firma, no por malware."
                                pie="steplauncher-v2.5.0-windows-amd64.exe · aviso al ejecutarlo en Windows"
                            />
                            <p>Si lo descargaste desde esta web o desde el GitHub oficial, podés continuar con tranquilidad: en el aviso hacé clic en "Más información" y luego en "Ejecutar de todas formas". Nunca lo hagas si el archivo viene de otro lado.</p>
                            <p>Estamos trabajando en ello: conseguir la firma de código y seguir creciendo para que Defender reconozca al launcher como seguro.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Qué significan las detecciones de VirusTotal?">
                            <p>StepLauncher es de código abierto y sus lanzamientos pueden analizarse públicamente en VirusTotal. En el instalador de Windows v2.5.0, <b>2 de 70 motores</b> marcaron el archivo: Microsoft Defender como <b>Trojan:Win32/Wacatac.B!ml</b> y Trapmine con una detección por aprendizaje automático (<b>Malicious.moderate.ml.score</b>).</p>
                            <p>Esto <b>no significa que haya un virus ni un troyano</b>. Las detecciones terminadas en <b>!ml</b> son heurísticas de modelos de aprendizaje automático, propensas a falsos positivos con ejecutables nuevos, sin firma digital o compilados con herramientas como Go. Además, el binario de Wails3 contiene cadenas como <b>--disable-features=msSmartScreenProtection</b> (un argumento que se le pasa a WebView2, el visor basado en Chromium) que por sí solas pueden activar esas heurísticas.</p>
                            <ReporteSeguridad
                                v-if="virustotal"
                                :captura="virustotal.captura"
                                alt="Análisis de StepLauncher en VirusTotal con 2 de 70 detecciones"
                                :veredicto="`VirusTotal: 2/70 — ${virustotal.veredicto}`"
                                :pie="`${virustotal.archivo} · analizado el ${virustotal.fecha}`"
                                :url="virustotal.reporte"
                                url-texto="Ver el análisis en VirusTotal"
                            />
                            <p>Lo que mostró el análisis:</p>
                            <ul>
                                <li><b>2 de 70 motores</b> con detección; la gran mayoría no detectó amenazas.</li>
                                <li>Sin detecciones de comportamiento por reglas MITRE, IDS o Sigma.</li>
                                <li>El ejecutable usa <b>Wails + WebView2</b>: es normal ver el proceso <b>msedgewebview2.exe</b> mientras se ejecuta.</li>
                                <li>Las conexiones encontradas son servicios que usa el launcher: GitHub, Mojang, Forge y Authlib Injector.</li>
                                <li>El ejecutable aún <b>no tiene firma digital Authenticode</b>, lo que suma puntos a las heurísticas.</li>
                                <li>Archivos temporales, claves de registro y procesos de WebView2: parte normal del funcionamiento de la app y su entorno.</li>
                            </ul>
                            <p>¿Cómo comprobarlo por tu cuenta? Descargá el mismo archivo desde el <a href="https://github.com/NovaStepStudio/StepLauncher/releases" target="_blank" rel="noopener">GitHub oficial</a>, verificá que su SHA-256 coincida con el <b>CHECKSUMS-SHA256.txt</b> del release y analizalo vos mismo en VirusTotal.</p>
                            <p>Y una nota de honestidad: si Defender sigue detectando una versión concreta, no lo ignores solo porque otros motores no la detecten. El archivo puede reanalizarse y, si corresponde, enviarse a Microsoft para revisión como posible falso positivo. No prometemos un "100% seguro": mostramos los resultados para que cada uno los verifique.</p>
                        </FaqItem>
                    </FaqGroup>
                    <FaqGroup id="juego" titulo="Juego y descargas">
                        <FaqItem pregunta="¿Qué versiones de Minecraft están disponibles?">
                            <p>Las de Minecraft: Java Edition, organizadas por instancias: cada instancia guarda su versión, el Java que le corresponde y su configuración propia. Podés tener perfiles vanilla, snapshots y perfiles con mods sin que se pisen entre sí, clonarlos para probar combinaciones y verificar o respaldar sus archivos cuando quieras.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Desde dónde se descargan el juego y los modloaders?">
                            <p>Todo se descarga desde los proyectos oficiales y se ejecuta en tu computadora:</p>
                            <ul>
                                <li><b>El juego,</b> desde la infraestructura oficial de Mojang (<a href="https://www.minecraft.net/" target="_blank" rel="noopener">minecraft.net</a>).</li>
                                <li><b>Los modloaders,</b> cada uno desde su sitio oficial: Forge (<a href="https://files.minecraftforge.net/" target="_blank" rel="noopener">files.minecraftforge.net</a>), Fabric (<a href="https://fabricmc.net/" target="_blank" rel="noopener">fabricmc.net</a>), Quilt (<a href="https://quiltmc.org/" target="_blank" rel="noopener">quiltmc.org</a>) y NeoForge (<a href="https://neoforged.net/" target="_blank" rel="noopener">neoforged.net</a>).</li>
                                <li><b>Los mods, modpacks, shaders y paquetes de recursos,</b> desde <a href="https://modrinth.com/" target="_blank" rel="noopener">Modrinth</a>, integrado al launcher.</li>
                            </ul>
                            <p>StepLauncher respeta las políticas de Mojang y Microsoft (EULA y términos de uso): no vende el juego ni otorga licencias.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Qué Java necesito?">
                            <p>Depende de la versión: las viejas (hasta 1.16.x) piden Java 8, las del medio 16/17 y las modernas (1.20.5 en adelante) 21. El launcher lo resuelve solo en modo automático u oficial de Mojang, o usa el runtime que descargaste o el de tu sistema según el modo elegido en Ajustes > Juego > Java. En Android corre un JRE 17 ARM64 pensado para el teléfono. El detalle está en <RouterLink to="/docs/java">Java</RouterLink>.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Es una cuenta premium? ¿Necesito tener el juego comprado?">
                            <p>No: la cuenta de StepLauncher no es premium ni genera cuentas del juego. Su Yggdrasil es una identidad alternativa e independiente que no desbloquea ni reemplaza la autenticación oficial: los servidores que exigen cuenta de Mojang o Microsoft la siguen exigiendo.</p>
                            <p>Para jugar necesitás tener derecho a Minecraft según las políticas de Mojang y Microsoft. Tenés el detalle legal en los <RouterLink to="/terms">Términos y condiciones</RouterLink>.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Cómo gestiono mods y modpacks en StepLauncher?">
                            <p>Con Modrinth dentro del launcher: buscá e instalá mods, modpacks, shaders y paquetes de recursos sin salir de la app. Cada instancia lleva su modloader (Forge, Fabric, Quilt o NeoForge) y su configuración propia. Si querés experimentar, cloná la instancia y probá combinaciones sin miedo a romper tu perfil principal.</p>
                        </FaqItem>
                    </FaqGroup>
                    <FaqGroup id="cuentas" titulo="Cuentas y Yggdrasil">
                        <FaqItem pregunta="¿Qué es el Yggdrasil de StepLauncher?">
                            <p>Es un servicio público de autenticación compatible con el protocolo abierto Yggdrasil, que verifica tu identidad dentro del juego: nombre, UUID y texturas (skin y capa). Cualquier servidor puede adoptarlo y cualquier jugador con cuenta puede usarlo.</p>
                            <p>Además, el launcher permite agregar servidores Yggdrasil externos de terceros, cada uno con sus propias cuentas y reglas.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Cómo funcionan el modo offline y el modo online?">
                            <p><b>En modo offline</b> jugás sin verificar tu identidad con nadie: tu cuenta no se comparte con ningún servicio.</p>
                            <p><b>En modo online</b> iniciás sesión contra el servicio Yggdrasil que vos elijas (StepLauncher u otro externo). El launcher recupera los datos de tu cuenta de ese servicio (nombre, UUID y texturas) y, al lanzar el juego con authlib-injector, es el propio Minecraft el que comparte tu identidad con el servidor asociado para verificarte y dejarte entrar.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Puedo usar mi skin y mi capa?">
                            <p>Sí. Las subís desde tu panel y se muestran en 3D en la web. En modo online viajan con tu identidad Yggdrasil y se ven en los servidores compatibles que acepten StepLauncher.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Mis datos se comparten con Mojang o Microsoft?">
                            <p>No. StepLauncher no envía tu cuenta ni tus datos personales a Mojang o Microsoft, y nunca verifica tu identidad con ellos. En modo online tu identidad solo llega al servicio Yggdrasil que elegiste y al servidor donde jugás.</p>
                            <p>Las descargas desde fuentes oficiales son como cualquier otra descarga: tu dispositivo se conecta a esa infraestructura para bajar los archivos, nada más. Tenés el detalle en la <RouterLink to="/privacy">Política de privacidad</RouterLink>.</p>
                        </FaqItem>
                        <FaqItem pregunta="¿Puedo agregar servidores Yggdrasil externos?">
                            <p>Sí, agregando su dirección en el launcher. Esos servicios son ajenos: no los operamos, no controlamos su seguridad o disponibilidad y no respondemos por lo que hagan. Usalos bajo tu responsabilidad y leé sus reglas antes de conectarte.</p>
                            <p><b>Nunca ingreses tu contraseña de StepLauncher en un servicio externo:</b> cada uno usa sus propios datos, que quedan guardados solo en tu dispositivo.</p>
                        </FaqItem>
                    </FaqGroup>
                    <FaqGroup id="datos" titulo="Datos y cuenta">
                        <FaqItem pregunta="¿Dónde están mis datos y cómo los borro?">
                            <p>Se guarda lo mínimo necesario: correo, usuario, perfil, texturas y sesiones de juego. Viven en Supabase con reglas que hacen que cada usuario solo pueda tocar su propia información, y la sesión queda guardada únicamente en tu navegador o dispositivo.</p>
                            <p>Desde tu panel ves y editás todo cuando quieras y cerrás tus sesiones, incluyendo las de juego. Si querés borrar tu cuenta completa con todos sus datos asociados, pedilo desde GitHub y lo procesamos. El detalle está en la <RouterLink to="/privacy">Política de privacidad</RouterLink> y las reglas de uso en los <RouterLink to="/terms">Términos y condiciones</RouterLink>.</p>
                        </FaqItem>
                    </FaqGroup>
                </template>
                <div v-if="buscando && totalVisibles === 0" class="StateCard">
                    <b>Nada coincide con esa búsqueda.</b>
                    <p>Probá con otras palabras, como "mods", "virustotal", "virus" o "smartscreen".</p>
                    <button class="Btn" type="button" @click="limpiar">Limpiar búsqueda</button>
                </div>
                <a v-else class="Volver" href="#faq-top" @click.prevent="volverArriba">
                    <IconArrowUp stroke="2" />
                    Volver arriba
                </a>
            </div>
        </div>
        <div class="Ayuda">
            <div class="AyudaTxt">
                <b>¿Seguís trabado?</b>
                <p>Si el FAQ no lo resuelve, descargá la última versión o revisá el proyecto en GitHub.</p>
            </div>
            <div class="Acciones">
                <RouterLink class="BtnPrimary" to="/download">Ir a descargas</RouterLink>
                <a class="Btn" href="https://github.com/NovaStepStudio/StepLauncher" target="_blank" rel="noopener">
                    <IconBrandGithub stroke="2" />
                    GitHub
                </a>
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
@use '../Home/Styles/Home' as *;

.Faq{
    display: flex;
    flex-direction: column;
    align-items: center;
    background: #000;
    padding: 8rem 1.5rem 4rem 1.5rem;
    .Top{
        display: flex;
        flex-direction: column;
        gap: 1.6rem;
        width: 100%;
        max-width: 78rem;
        margin-bottom: 2.5rem;
        .Intro{
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: .9rem;
            padding: 1.8rem 0 0 0;
            .Ruta{
                @include etiqueta;
                margin: 0;
                svg{
                    width: .95rem;
                    height: .95rem;
                }
                i{
                    width: 3px;
                    height: 3px;
                    border-radius: 99rem;
                    background: #ffffff59;
                }
                .Aqui{
                    color: #fff;
                }
            }
            h1{
                margin: 0;
                font-family: 'Lexend';
                font-size: clamp(2.3rem, 5vw, 3.6rem);
                font-weight: 700;
                line-height: 1.02;
                letter-spacing: -.03em;
            }
            .Bajada{
                margin: 0;
                max-width: 36rem;
                font-size: .92rem;
                line-height: 1.7;
                color: #ffffff9e;
            }
            .Search{
                display: flex;
                align-items: center;
                gap: .6rem;
                width: 100%;
                max-width: 34rem;
                padding: .8rem 1.1rem;
                border-radius: 99rem;
                border: 1px solid #ffffff2e;
                background: #ffffff0d;
                box-shadow: 0 0 0 4px #ffffff08;
                transition: border-color 150ms, box-shadow 150ms;
                &:focus-within{
                    border-color: #ffffff60;
                    box-shadow: 0 0 0 4px #ffffff12;
                }
                svg{
                    width: 1.15rem;
                    height: 1.15rem;
                    flex-shrink: 0;
                    opacity: .55;
                }
                input{
                    width: 100%;
                    border: 0;
                    outline: 0;
                    background: transparent;
                    color: #fff;
                    font-size: .9rem;
                    font-family: inherit;
                    &::placeholder{
                        color: #ffffff55;
                    }
                    &::-webkit-search-cancel-button{
                        display: none;
                    }
                }
                .Clear{
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    width: 1.7rem;
                    height: 1.7rem;
                    flex-shrink: 0;
                    padding: 0;
                    border-radius: 99rem;
                    border: 1px solid #ffffff25;
                    background: #ffffff10;
                    color: #fff;
                    cursor: pointer;
                    svg{
                        width: .9rem;
                        height: .9rem;
                        opacity: 1;
                    }
                    &:hover{
                        background: #ffffff1c;
                    }
                }
                .Kbd{
                    flex-shrink: 0;
                    min-width: 2rem;
                    text-align: center;
                    padding: .2rem .55rem;
                    border-radius: .45rem;
                    border: 1px solid #ffffff25;
                    background: #fff;
                    color: #000;
                    font-size: .72rem;
                    font-weight: 800;
                    font-family: 'Lexend';
                }
            }
            .Sugerencias{
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: .45rem;
                span{
                    font-size: .75rem;
                    opacity: .45;
                }
                .Chip{
                    padding: .35rem .8rem;
                    border-radius: 99rem;
                    border: 1px solid #ffffff20;
                    background: transparent;
                    color: #ffffffc8;
                    font-size: .75rem;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    transition: background 150ms, color 150ms, border-color 150ms;
                    &:hover{
                        background: #ffffff14;
                        color: #fff;
                        border-color: #ffffff40;
                    }
                }
            }
            .Meta{
                margin: .2rem 0 0 0;
                font-size: .75rem;
                opacity: .45;
            }
        }
        .Temas{
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: .7rem;
            width: 100%;
            .Tema{
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                gap: .5rem;
                padding: .95rem 1rem;
                border-radius: .8rem;
                border: 1px solid #ffffff14;
                background: #ffffff08;
                color: #fff;
                text-decoration: none;
                transition: border-color 150ms, background 150ms, transform 150ms;
                &:hover{
                    border-color: #ffffff30;
                    background: #ffffff0d;
                    transform: translateY(-2px);
                }
                .TemaTop{
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    width: 100%;
                    .TemaIcon{
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        width: 2.1rem;
                        height: 2.1rem;
                        flex-shrink: 0;
                        border-radius: .55rem;
                        border: 1px solid #ffffff1c;
                        background: #00000060;
                        svg{
                            width: 1.1rem;
                            height: 1.1rem;
                        }
                    }
                    i{
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        min-width: 1.5rem;
                        height: 1.5rem;
                        padding: 0 .35rem;
                        border-radius: 99rem;
                        border: 1px solid #ffffff20;
                        background: #ffffff0d;
                        font-style: normal;
                        font-size: .68rem;
                        font-weight: 800;
                        flex-shrink: 0;
                    }
                }
                b{
                    font-family: 'Lexend';
                    font-size: .8rem;
                    line-height: 1.4;
                }
                small{
                    font-size: .68rem;
                    line-height: 1.5;
                    opacity: .5;
                }
            }
        }
    }
    .Cuerpo{
        display: grid;
        grid-template-columns: 14rem 1fr;
        align-items: start;
        gap: 2rem;
        width: 100%;
        max-width: 78rem;
        scroll-margin-top: 5rem;
        .Side{
            position: sticky;
            top: 5.5rem;
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: .15rem;
            max-height: calc(100dvh - 7rem);
            overflow-y: auto;
            padding: 1rem .8rem;
            border: 1px solid #ffffff10;
            border-radius: 1rem;
            background: #ffffff03;
            box-sizing: border-box;
            b{
                margin-bottom: .4rem;
                padding-left: .9rem;
                font-size: .68rem;
                text-transform: uppercase;
                letter-spacing: .12em;
                opacity: .4;
                font-family: 'Lexend';
            }
            a{
                position: relative;
                display: flex;
                align-items: center;
                gap: .5rem;
                padding: .5rem .9rem .5rem .9rem;
                border-left: 2px solid #ffffff1c;
                font-size: .82rem;
                color: #ffffffa6;
                text-decoration: none;
                transition: color 150ms, border-color 150ms, background 150ms;
                .Dot{
                    display: none;
                }
                &:hover{
                    color: #fff;
                    border-color: #ffffff60;
                }
                &.active{
                    color: #fff;
                    border-color: #fff;
                    background: linear-gradient(90deg, #ffffff10, transparent);
                }
                i{
                    margin-left: auto;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    min-width: 1.4rem;
                    height: 1.4rem;
                    padding: 0 .3rem;
                    border-radius: 99rem;
                    background: #ffffff0d;
                    border: 1px solid #ffffff14;
                    font-style: normal;
                    font-size: .65rem;
                    font-weight: 700;
                }
            }
        }
        .Main{
            display: flex;
            flex-direction: column;
            gap: 2rem;
            min-width: 0;
            .ResultCount{
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: .4rem;
                margin: 0;
                font-size: .8rem;
                opacity: .6;
                .LinkBtn{
                    padding: 0;
                    border: 0;
                    background: transparent;
                    color: #fff;
                    font-size: inherit;
                    font-weight: 700;
                    font-family: inherit;
                    cursor: pointer;
                    text-decoration: underline;
                    text-underline-offset: 3px;
                }
            }
            .Volver{
                align-self: center;
                display: flex;
                align-items: center;
                gap: .4rem;
                font-size: .78rem;
                color: #ffffffa6;
                text-decoration: none;
                padding: .55rem 1.1rem;
                border-radius: 99rem;
                border: 1px solid transparent;
                transition: background 150ms, color 150ms, border-color 150ms;
                svg{
                    width: .95rem;
                    height: .95rem;
                }
                &:hover{
                    background: #ffffff10;
                    color: #fff;
                    border-color: #ffffff18;
                }
            }
            .StateCard{
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 1rem;
                padding: 2rem;
                border-radius: 1rem;
                border: 1px dashed #ffffff30;
                background: #ffffff05;
                text-align: center;
                b{
                    font-size: .9rem;
                    font-family: 'Lexend';
                }
                p{
                    margin: 0;
                    font-size: .8rem;
                    opacity: .55;
                }
                .Btn{
                    padding: .6rem 1.3rem;
                    border-radius: .55rem;
                    font-size: .82rem;
                    font-weight: 700;
                    font-family: inherit;
                    background: #fff;
                    color: #000;
                    border: 1px solid #fff;
                    cursor: pointer;
                    &:hover{
                        filter: brightness(.85);
                    }
                }
            }
        }
    }
    .Ayuda{
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1.2rem;
        width: 100%;
        max-width: 78rem;
        margin-top: 2.5rem;
        padding: 1.4rem 1.5rem;
        border-radius: 1rem;
        border: 1px solid #ffffff14;
        background: #070708;
        color: #fff;
        .AyudaTxt{
            display: flex;
            flex-direction: column;
            gap: .25rem;
            b{
                font-family: 'Lexend';
                font-size: .98rem;
                font-weight: 600;
            }
            p{
                margin: 0;
                font-size: .8rem;
                line-height: 1.65;
                color: #ffffff73;
            }
        }
        .Acciones{
            display: flex;
            gap: .5rem;
            flex-shrink: 0;
            .BtnPrimary,
            .Btn{
                display: flex;
                justify-content: center;
                align-items: center;
                gap: .4rem;
                padding: .65rem 1.2rem;
                border-radius: 99rem;
                border: 1px solid transparent;
                font-size: .82rem;
                font-weight: 700;
                font-family: inherit;
                text-decoration: none;
                cursor: pointer;
                transition: background 150ms, border-color 150ms, transform 150ms;
                &:hover{
                    transform: translateY(-1px);
                }
                svg{
                    width: 1rem;
                    height: 1rem;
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
    }
}
@media (max-width: 1000px){
    .Faq{
        .Top{
            .Intro{
                padding-top: .5rem;
                h1{
                    font-size: 2.1rem;
                }
                .Search,
                .Bajada{
                    max-width: none;
                }
            }
            .Temas{
                grid-template-columns: repeat(3, 1fr);
            }
        }
        .Cuerpo{
            grid-template-columns: 1fr;
            .Side{
                position: static;
                flex-direction: row;
                align-items: center;
                gap: .5rem;
                max-height: none;
                overflow-x: auto;
                padding: 0 0 .3rem 0;
                border: 0;
                background: transparent;
                b{
                    display: none;
                }
                a{
                    flex-shrink: 0;
                    padding: .5rem .9rem;
                    border-left: 0;
                    border: 1px solid #ffffff25;
                    background: #ffffff08;
                    border-radius: 99rem;
                    &.active{
                        background: #fff;
                        color: #000;
                        border-color: #fff;
                        i{
                            background: #00000014;
                            border-color: transparent;
                        }
                    }
                }
            }
        }
    }
}
@media (max-width: 600px){
    .Faq{
        padding: 5.5rem 1rem 3rem 1rem;
        .Top{
            .Intro{
                h1{
                    font-size: 1.8rem;
                }
            }
            .Temas{
                grid-template-columns: 1fr 1fr;
            }
        }
        .Ayuda{
            flex-direction: column;
            align-items: stretch;
            text-align: left;
            .Acciones{
                flex-direction: column;
                align-items: stretch;
            }
        }
    }
}
</style>
