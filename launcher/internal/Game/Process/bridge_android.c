#include <dlfcn.h>
#include <jni.h>
#include <stdio.h>
#include <string.h>
#include <android/native_window.h>

/* Ruta del libpojavexec.so desplegado por StepRuntime. La fija el servicio
 * después de extraer los assets; el JNI la usa para entregar el Surface. */
static char sr_pojavexec_path[1024] = {0};
/* La biblioteca se abre una sola vez y se mantiene cargada: su constructor
 * publica POJAV_ENVIRON y el proceso JVM reutiliza ese mismo struct. */
static void *sr_pojavexec_handle = NULL;
/* JNI_OnLoad de Dalvik solo debe ejecutarse una vez (el del JVM es otro). */
static int sr_dalvik_onload_done = 0;

void sr_set_pojavexec_path(const char *path) {
    if (path == NULL) {
        sr_pojavexec_path[0] = '\0';
        return;
    }
    strncpy(sr_pojavexec_path, path, sizeof(sr_pojavexec_path) - 1);
    sr_pojavexec_path[sizeof(sr_pojavexec_path) - 1] = '\0';
}

static void *sr_open_pojavexec(void) {
    if (sr_pojavexec_handle != NULL) return sr_pojavexec_handle;
    if (sr_pojavexec_path[0] == '\0') {
        fprintf(stderr, "StepRuntime: ruta de libpojavexec sin fijar\n");
        return NULL;
    }
    sr_pojavexec_handle = dlopen(sr_pojavexec_path, RTLD_LAZY | RTLD_GLOBAL);
    if (sr_pojavexec_handle == NULL) {
        fprintf(stderr, "StepRuntime: no se pudo cargar %s: %s\n",
                sr_pojavexec_path, dlerror());
    }
    return sr_pojavexec_handle;
}

/* Ejecuta el JNI_OnLoad de la copia Dalvik de libpojavexec.
 *
 * Pojav lo dispara con System.loadLibrary("pojavexec") desde la app; aquí la
 * biblioteca se abre con dlopen (que NO llama a JNI_OnLoad). Sin este paso,
 * cuando el JVM carga la biblioteca su JNI_OnLoad cree que el JavaVM del juego
 * es el de Dalvik, guarda runtimeJavaVMPtr = NULL y pojavInit revienta al
 * adjuntar el hilo GLFW. Llamarlo con el VM de Dalvik deja el camino correcto:
 * la segunda carga (la del JVM) entra por la rama "Saving JVM environ".
 *
 * Devuelve 1 si el JavaVM de Dalvik quedó registrado. */
static int sr_init_dalvik_vm(JNIEnv *env, void *handle) {
    if (sr_dalvik_onload_done) return 1;
    if (env == NULL) return 0;

    /* JNI_OnLoad hace FindClass/GetStaticMethodID sin comprobar NULL: si la
     * clase Dalvik no estuviera en el APK, el proceso moriría dentro. Se
     * comprueba antes para poder abortar el lanzamiento con un mensaje. */
    jclass bridge = (*env)->FindClass(env, "org/lwjgl/glfw/CallbackBridge");
    if (bridge == NULL) {
        fprintf(stderr, "StepRuntime: falta org.lwjgl.glfw.CallbackBridge en el APK\n");
        if ((*env)->ExceptionCheck(env)) (*env)->ExceptionClear(env);
        return 0;
    }
    (*env)->DeleteLocalRef(env, bridge);

    typedef jint (*SrOnLoadFn)(JavaVM *, void *);
    SrOnLoadFn on_load = (SrOnLoadFn) dlsym(handle, "JNI_OnLoad");
    if (on_load == NULL) {
        fprintf(stderr, "StepRuntime: JNI_OnLoad no exportado por libpojavexec\n");
        return 0;
    }
    JavaVM *vm = NULL;
    if ((*env)->GetJavaVM(env, &vm) != JNI_OK || vm == NULL) {
        fprintf(stderr, "StepRuntime: no se pudo obtener el JavaVM de Dalvik\n");
        return 0;
    }
    jint version = on_load(vm, NULL);
    if ((*env)->ExceptionCheck(env)) {
        fprintf(stderr, "StepRuntime: JNI_OnLoad(Dalvik) dejó una excepción\n");
        (*env)->ExceptionDescribe(env);
        (*env)->ExceptionClear(env);
        return 0;
    }
    sr_dalvik_onload_done = 1;
    fprintf(stderr, "StepRuntime: JNI_OnLoad(Dalvik) = 0x%x\n", (unsigned) version);
    return 1;
}

/* Devuelve la ANativeWindow que el puente guardó (primer campo de
 * pojav_environ) para confirmar que el Surface llegó de verdad. */
static void *sr_current_window(void *handle) {
    void **slot = (void **) dlsym(handle, "pojav_environ");
    if (slot == NULL || *slot == NULL) return NULL;
    return *(void **) (*slot);
}

/* Reenvía el Surface de Android a la función JNI de Pojav, que lo convierte
 * en ANativeWindow y lo deja listo para EGL/GLFW. Devuelve 1 solo cuando la
 * ventana nativa quedó registrada; el frontend espera esa confirmación antes
 * de arrancar la JVM. */
int sr_forward_surface(void *env_ptr, void *clazz, void *surface) {
    if (surface == NULL || env_ptr == NULL) return 0;
    void *handle = sr_open_pojavexec();
    if (handle == NULL) return 0;

    JNIEnv *env = (JNIEnv *) env_ptr;
    if (!sr_init_dalvik_vm(env, handle)) return 0;

    typedef void (*SetupBridgeFn)(JNIEnv *, jclass, jobject);
    SetupBridgeFn setup = (SetupBridgeFn) dlsym(handle,
        "Java_net_kdt_pojavlaunch_utils_JREUtils_setupBridgeWindow");
    if (setup == NULL) {
        fprintf(stderr, "StepRuntime: setupBridgeWindow no exportado\n");
        return 0;
    }
    setup(env, (jclass) clazz, (jobject) surface);
    if ((*env)->ExceptionCheck(env)) {
        fprintf(stderr, "StepRuntime: setupBridgeWindow dejó una excepción\n");
        (*env)->ExceptionDescribe(env);
        (*env)->ExceptionClear(env);
        return 0;
    }

    void *window = sr_current_window(handle);
    fprintf(stderr, "StepRuntime: Surface entregado (ANativeWindow=%p)\n", window);
    return window != NULL ? 1 : 0;
}

/* Tamaño real de la ventana nativa del juego. Se consulta justo antes de
 * crear la JVM para pasarle a GLFW el mismo ancho y alto con los que nació el
 * Surface (incluido el margen horizontal); si no, el stub de GLFW arranca con
 * un tamaño fijo y el splash de Minecraft no ocupa la pantalla.
 *
 * libwails.so no se enlaza con -landroid, así que ANativeWindow_getWidth/Height
 * se resuelven en runtime con dlsym (mismo patrón que pojav_environ y
 * setupBridgeWindow). Si no se resuelven, se devuelve 0 y el motor usa el
 * valor por defecto. */
int sr_surface_size(int *width, int *height) {
    if (width == NULL || height == NULL) return 0;
    void *handle = sr_open_pojavexec();
    if (handle == NULL) return 0;
    ANativeWindow *window = (ANativeWindow *) sr_current_window(handle);
    if (window == NULL) return 0;

    typedef int32_t (*SrWindowWidthFn)(ANativeWindow *);
    typedef int32_t (*SrWindowHeightFn)(ANativeWindow *);
    static SrWindowWidthFn get_width = NULL;
    static SrWindowHeightFn get_height = NULL;
    if (get_width == NULL) {
        get_width = (SrWindowWidthFn) dlsym(RTLD_DEFAULT, "ANativeWindow_getWidth");
    }
    if (get_height == NULL) {
        get_height = (SrWindowHeightFn) dlsym(RTLD_DEFAULT, "ANativeWindow_getHeight");
    }
    if (get_width == NULL || get_height == NULL) {
        fprintf(stderr, "StepRuntime: ANativeWindow_getWidth/Height no disponible\n");
        return 0;
    }

    *width = get_width(window);
    *height = get_height(window);
    return (*width > 0 && *height > 0) ? 1 : 0;
}
