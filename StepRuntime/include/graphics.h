#ifndef SR_GRAPHICS_H
#define SR_GRAPHICS_H

/*
 * Perfiles gráficos de Android. Minecraft pide OpenGL de escritorio; Android
 * ofrece GLES/EGL/Vulkan. Este módulo fija el entorno que esperan los builds
 * de LWJGL/GLFW de Pojav. El puente nativo Surface -> ANativeWindow/EGL se
 * añadirá aquí cuando se integre el NDK (ver docs en README.md).
 */
typedef enum {
    SR_RENDER_AUTO = 0,
    SR_RENDER_GLES2,
    SR_RENDER_GLES3,
    SR_RENDER_ZINK,
    SR_RENDER_FREEDRENO,
    SR_RENDER_PANFROST,
    SR_RENDER_VIRGL
} SrRenderer;

SrRenderer sr_renderer_from_name(const char *name);
const char *sr_renderer_name(SrRenderer renderer);

/* Aplica el entorno del perfil. Devuelve 0 si ha podido fijar las variables. */
int sr_graphics_apply(SrRenderer renderer, const char *native_dir,
                      const char *cache_dir, int force_vsync);

/* Escribe en stdout el perfil y las variables que usa (modo diagnóstico). */
void sr_graphics_print(SrRenderer renderer, const char *native_dir,
                       const char *cache_dir, int force_vsync);

#endif /* SR_GRAPHICS_H */
