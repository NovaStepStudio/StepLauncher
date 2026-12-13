#define _POSIX_C_SOURCE 200809L

#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "graphics.h"
#include "log.h"

struct RendererInfo {
    SrRenderer id;
    const char *name;
    const char *pojav;
    const char *libgl_es;
    const char *mesa_driver;
};

static const struct RendererInfo RENDERERS[] = {
    { SR_RENDER_AUTO,      "auto",      NULL,          NULL,  NULL },
    { SR_RENDER_GLES2,     "gles2",     "opengles2",   "2",   NULL },
    { SR_RENDER_GLES3,     "gles3",     "opengles3_ltw", "3", NULL },
    { SR_RENDER_ZINK,      "zink",      "vulkan_zink", "3",   "zink" },
    { SR_RENDER_FREEDRENO, "freedreno", "vulkan_zink", "3",   "zink" },
    { SR_RENDER_PANFROST,  "panfrost",  "vulkan_zink", "3",   "panfrost" },
    { SR_RENDER_VIRGL,     "virgl",     "virgl",       "3",   "virgl" }
};

static const size_t RENDERER_COUNT = sizeof(RENDERERS) / sizeof(RENDERERS[0]);

SrRenderer sr_renderer_from_name(const char *name)
{
    size_t i;
    if (name == NULL || name[0] == '\0') return SR_RENDER_AUTO;
    for (i = 0; i < RENDERER_COUNT; i++) {
        if (strcmp(name, RENDERERS[i].name) == 0) return RENDERERS[i].id;
    }
    return SR_RENDER_AUTO;
}

const char *sr_renderer_name(SrRenderer renderer)
{
    size_t i;
    for (i = 0; i < RENDERER_COUNT; i++) {
        if (RENDERERS[i].id == renderer) return RENDERERS[i].name;
    }
    return "auto";
}

/* Variables de escritorio que StepLauncher fija para Mesa/NVIDIA. En Android
 * no tienen sentido y pueden hacer que el linker cargue el driver equivocado. */
static void clear_desktop_graphics_env(void)
{
    static const char *keys[] = {
        "DRI_PRIME", "__NV_PRIME_RENDER_OFFLOAD", "__VK_LAYER_NV_optimus",
        "__GLX_VENDOR_LIBRARY_NAME", "LIBGL_ALWAYS_SOFTWARE",
        "MESA_SHADER_CACHE_MAX_SIZE", "MESA_DISK_CACHE_SINGLE_FILE",
        "mesa_glthread", "vblank_mode", "__GL_SYNC_TO_VBLANK",
        "MESA_VK_WSI_PRESENT_MODE"
    };
    size_t i;
    for (i = 0; i < sizeof(keys) / sizeof(keys[0]); i++) {
        if (getenv(keys[i]) != NULL) {
            sr_log(SR_LOG_DEBUG, "graphics", "limpiando variable de escritorio %s", keys[i]);
            unsetenv(keys[i]);
        }
    }
}

static int setenvf(const char *key, const char *fmt, ...)
{
    va_list ap;
    int n;
    char *value;

    va_start(ap, fmt);
    n = vsnprintf(NULL, 0, fmt, ap);
    va_end(ap);
    if (n < 0) return -1;

    value = malloc((size_t)n + 1);
    if (value == NULL) return -1;

    va_start(ap, fmt);
    vsnprintf(value, (size_t)n + 1, fmt, ap);
    va_end(ap);

    sr_log(SR_LOG_DEBUG, "graphics", "fijando %s=%s", key, value);
    n = setenv(key, value, 1);
    free(value);
    return n;
}

static int setenv_logged(const char *key, const char *value)
{
    sr_log(SR_LOG_DEBUG, "graphics", "fijando %s=%s", key, value);
    return setenv(key, value, 1);
}

static const struct RendererInfo *info_for(SrRenderer renderer)
{
    size_t i;
    if (renderer == SR_RENDER_AUTO) renderer = SR_RENDER_GLES2;
    for (i = 0; i < RENDERER_COUNT; i++) {
        if (RENDERERS[i].id == renderer) return &RENDERERS[i];
    }
    return &RENDERERS[1];
}

static void apply_common(const char *native_dir, const char *cache_dir, int force_vsync)
{
    if (native_dir != NULL && native_dir[0] != '\0') {
        const char *old = getenv("LD_LIBRARY_PATH");
        sr_log(SR_LOG_DEBUG, "graphics", "LD_LIBRARY_PATH heredado=%s",
               old != NULL ? old : "(vacío)");
        if (old == NULL || old[0] == '\0') {
            setenvf("LD_LIBRARY_PATH", "%s", native_dir);
        } else {
            setenvf("LD_LIBRARY_PATH", "%s:%s", native_dir, old);
        }
        setenv_logged("POJAV_NATIVEDIR", native_dir);
    }
    if (cache_dir != NULL && cache_dir[0] != '\0') {
        setenv_logged("MESA_GLSL_CACHE_DIR", cache_dir);
        setenvf("VTEST_SOCKET_NAME", "%s/.virgl_test", cache_dir);
    }
    if (force_vsync) setenv_logged("FORCE_VSYNC", "1");
}

int sr_graphics_apply(SrRenderer renderer, const char *native_dir,
                      const char *cache_dir, int force_vsync)
{
    const struct RendererInfo *info;

    clear_desktop_graphics_env();
    info = info_for(renderer);
    sr_log(SR_LOG_INFO, "graphics", "perfil seleccionado=%s (traductor OpenGL→Android)",
           info->name);
    apply_common(native_dir, cache_dir, force_vsync);

    if (info->pojav != NULL) setenv_logged("POJAV_RENDERER", info->pojav);
    if (info->libgl_es != NULL) setenv_logged("LIBGL_ES", info->libgl_es);
    if (info->mesa_driver != NULL) {
        setenv_logged("MESA_LOADER_DRIVER_OVERRIDE", info->mesa_driver);
        setenv_logged("GALLIUM_DRIVER", info->mesa_driver);
    }
    if (renderer == SR_RENDER_GLES3) {
        setenv_logged("POJAVEXEC_EGL", "libltw.so");
    }
    if (renderer == SR_RENDER_FREEDRENO) {
        setenv_logged("POJAV_LOAD_TURNIP", "1");
    }
    sr_log(SR_LOG_INFO, "graphics", "entorno gráfico aplicado correctamente");
    return 0;
}

void sr_graphics_print(SrRenderer renderer, const char *native_dir,
                       const char *cache_dir, int force_vsync)
{
    const struct RendererInfo *info = info_for(renderer);
    static const char *keys[] = {
        "POJAV_RENDERER", "LIBGL_ES", "LIBGL_ALWAYS_SOFTWARE",
        "MESA_LOADER_DRIVER_OVERRIDE", "GALLIUM_DRIVER", "POJAV_LOAD_TURNIP",
        "POJAVEXEC_EGL", "POJAV_NATIVEDIR", "LD_LIBRARY_PATH",
        "MESA_GLSL_CACHE_DIR", "VTEST_SOCKET_NAME", "FORCE_VSYNC"
    };
    size_t i;

    printf("Perfil gráfico: %s\n", info->name);
    for (i = 0; i < sizeof(keys) / sizeof(keys[0]); i++) {
        const char *value = getenv(keys[i]);
        printf("  %-30s %s\n", keys[i], value != NULL ? value : "(sin fijar)");
    }
    (void)native_dir;
    (void)cache_dir;
    (void)force_vsync;
}
