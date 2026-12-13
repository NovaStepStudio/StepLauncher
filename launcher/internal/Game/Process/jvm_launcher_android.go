//go:build android && cgo

package process

/*
#cgo LDFLAGS: -ldl
#include <dlfcn.h>
#include <dirent.h>
#include <elf.h>
#include <errno.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <sys/types.h>

typedef unsigned char sr_jboolean;

typedef int SrJliLaunch(
    int argc, char **argv,
    int jargc, const char **jargv,
    int appclassc, const char **appclassv,
    const char *fullversion, const char *dotversion,
    const char *pname, const char *lname,
    sr_jboolean javaargs, sr_jboolean cpwildcard,
    sr_jboolean javaw, int ergo
);

// HotSpot solo admite una JVM por proceso: en cuanto JLI_Launch crea la VM,
// este proceso queda "usado" y una segunda creación lo mata con SIGSEGV. La
// bandera permite al launcher saber que la siguiente partida exige reiniciar
// la app (proceso nuevo) en vez de intentarlo otra vez aquí.
static volatile int sr_jvm_created = 0;

static int sr_jvm_created_flag(void) {
    return sr_jvm_created;
}

// Crea un proceso hijo y lanza la JVM dentro de él con JLI_Launch, sin
// execve(): Android prohíbe ejecutar binarios desde el directorio de datos,
// pero sí permite mapear .so con PROT_EXEC, que es lo que hace dlopen.
static int sr_launch_jvm_fork(int argc, char **argv, const char *workDir,
                              const char *logPath, const char *jliPath,
                              const char *libsDir) {
    pid_t pid = fork();
    if (pid != 0) return (int)pid;

    if (workDir != NULL && chdir(workDir) != 0) {
        fprintf(stderr, "StepRuntime: no se pudo entrar en %s\n", workDir);
    }
    if (logPath != NULL) {
        FILE *f = fopen(logPath, "a");
        if (f != NULL) {
            dup2(fileno(f), 1);
            dup2(fileno(f), 2);
            fclose(f);
        }
    }

    // Android ignora LD_LIBRARY_PATH en dlopen: se actualiza el namespace del
    // linker con el símbolo interno que ya usa Pojav, y además se carga JLI
    // por ruta absoluta para no depender de la búsqueda.
    if (libsDir != NULL) {
        void *hook = dlsym(RTLD_DEFAULT, "android_update_LD_LIBRARY_PATH");
        if (hook != NULL) {
            ((void (*)(const char *)) hook)(libsDir);
        }
    }
    void *handle = (jliPath != NULL) ? dlopen(jliPath, RTLD_LAZY | RTLD_GLOBAL) : NULL;
    if (handle == NULL) handle = dlopen("libjli.so", RTLD_LAZY | RTLD_GLOBAL);
    if (handle == NULL) {
        fprintf(stderr, "StepRuntime: dlopen libjli.so: %s (ruta=%s)\n",
                dlerror(), jliPath != NULL ? jliPath : "(null)");
        _exit(120);
    }
    SrJliLaunch *launch = (SrJliLaunch *) dlsym(handle, "JLI_Launch");
    if (launch == NULL) {
        fprintf(stderr, "StepRuntime: dlsym JLI_Launch: %s\n", dlerror());
        _exit(121);
    }

    int code = launch(argc, argv, 0, NULL, 0, NULL,
                      "1.8.0-internal", "1.8", "java", "openjdk",
                      0, 1, 0, 0);
    _exit(code);
}

// Busca una biblioteca concreta en todas las carpetas del JRE. libjvm.so
// vive en lib/server y el resto en lib/, así que no se puede recorrer carpeta
// por carpeta: hay que agotar todas las rutas para cada nombre.
static void *sr_load_in_dirs(const char *libsDir, const char *name) {
    if (libsDir == NULL || name == NULL) return NULL;
    char copy[4096];
    strncpy(copy, libsDir, sizeof(copy) - 1);
    copy[sizeof(copy) - 1] = '\0';
    char *save = NULL;
    for (char *dir = strtok_r(copy, ":", &save); dir != NULL;
         dir = strtok_r(NULL, ":", &save)) {
        char full[4096];
        snprintf(full, sizeof(full), "%s/%s", dir, name);
        void *lib = dlopen(full, RTLD_LAZY | RTLD_GLOBAL);
        if (lib != NULL) return lib;
    }
    return NULL;
}

// libc++_shared.so es la dependencia externa de los .so del binpack OpenJDK
// (el JRE de Pojav no la usa). Debe estar cargada antes que libpojavexec y que
// cualquier biblioteca del JRE; el resto del orden lo decide el resolvedor de
// dependencias ELF de sr_preload_auto().
static void sr_preload_cxx_runtime(const char *libsDir) {
    if (libsDir == NULL) return;
    if (sr_load_in_dirs(libsDir, "libc++_shared.so") != NULL) {
        fprintf(stderr, "StepRuntime: base cargada libc++_shared.so\n");
    } else {
        fprintf(stderr, "StepRuntime: AVISO: libc++_shared.so no está en %s\n", libsDir);
    }
}

// ------------------------------------------------------------------
// Precarga automática por dependencias ELF
//
// Android 15+ ya no exporta android_update_LD_LIBRARY_PATH, así que
// el linker del namespace clns-N solo resuelve los NEEDED que ya están
// cargados globalmente. En vez de mantener una lista fija por versión
// de Java, cada .so se lee como ELF64, se extraen sus DT_NEEDED y se
// carga en orden topológico: primero las dependencias, después quien
// las usa. Una lista fija se queda corta en cuanto cambia el binpack.
// ------------------------------------------------------------------

#define SR_MAX_LIBS 512
#define SR_MAX_DEPS 64
#define SR_MAX_NAME 192
#define SR_MAX_PATH 2048

typedef struct {
    char path[SR_MAX_PATH];
    char file[SR_MAX_NAME];
    char soname[SR_MAX_NAME];
    char needed[SR_MAX_DEPS][SR_MAX_NAME];
    int needed_count;
    int parsed;
    int loaded;
    int failed;
    int visiting;
} SrElfLib;

static const char *sr_basename(const char *path, char *out, size_t outsz) {
    const char *slash = strrchr(path, '/');
    const char *name = slash != NULL ? slash + 1 : path;
    snprintf(out, outsz, "%s", name);
    return out;
}

// Traduce una dirección virtual del ELF a un puntero dentro del archivo
// mapeado usando la tabla de segmentos PT_LOAD.
static const char *sr_vaddr_to_file(const unsigned char *map, size_t size,
                                    const Elf64_Phdr *phdrs, int phnum,
                                    Elf64_Addr addr) {
    for (int i = 0; i < phnum; i++) {
        const Elf64_Phdr *ph = &phdrs[i];
        if (ph->p_type != PT_LOAD) continue;
        if (addr < ph->p_vaddr || addr >= ph->p_vaddr + ph->p_filesz) continue;
        uint64_t off = ph->p_offset + (addr - ph->p_vaddr);
        if (off >= size) return NULL;
        return (const char *) map + off;
    }
    return NULL;
}

// Lee DT_SONAME y la lista DT_NEEDED de un .so ELF64. Devuelve 0 si se pudo
// parsear; -1 si el archivo no es un ELF64 válido (se intentará cargar igual).
static int sr_elf_dependencies(const char *path, char *soname, size_t soname_size,
                               char needed[][SR_MAX_NAME], int max_needed,
                               int *needed_count) {
    int fd = open(path, O_RDONLY | O_CLOEXEC);
    struct stat st;
    if (fd < 0) return -1;
    if (fstat(fd, &st) != 0 || st.st_size < (off_t) sizeof(Elf64_Ehdr)) {
        close(fd);
        return -1;
    }
    size_t size = (size_t) st.st_size;
    void *raw = mmap(NULL, size, PROT_READ, MAP_PRIVATE, fd, 0);
    close(fd);
    if (raw == MAP_FAILED) return -1;

    const unsigned char *map = (const unsigned char *) raw;
    const Elf64_Ehdr *eh = (const Elf64_Ehdr *) raw;
    int result = -1;
    soname[0] = '\0';
    *needed_count = 0;

    if (memcmp(eh->e_ident, ELFMAG, SELFMAG) != 0 ||
        eh->e_ident[EI_CLASS] != ELFCLASS64 ||
        eh->e_ident[EI_DATA] != ELFDATA2LSB ||
        eh->e_phoff == 0 || eh->e_phentsize != sizeof(Elf64_Phdr) ||
        eh->e_phoff + (uint64_t) eh->e_phnum * sizeof(Elf64_Phdr) > size) {
        goto done;
    }

    const Elf64_Phdr *phdrs = (const Elf64_Phdr *) (map + eh->e_phoff);
    const Elf64_Dyn *dyn = NULL;
    size_t dyn_count = 0;
    Elf64_Addr strtab_addr = 0;
    uint64_t strtab_size = 0;
    int soname_index = -1;
    int needed_index[SR_MAX_DEPS];
    int needed_total = 0;

    for (int i = 0; i < eh->e_phnum; i++) {
        if (phdrs[i].p_type != PT_DYNAMIC) continue;
        if (phdrs[i].p_offset + phdrs[i].p_filesz > size) goto done;
        dyn = (const Elf64_Dyn *) (map + phdrs[i].p_offset);
        dyn_count = (size_t) (phdrs[i].p_filesz / sizeof(Elf64_Dyn));
        break;
    }
    if (dyn == NULL) goto done;

    for (size_t i = 0; i < dyn_count; i++) {
        if (dyn[i].d_tag == DT_NULL) break;
        switch (dyn[i].d_tag) {
        case DT_STRTAB:
            strtab_addr = dyn[i].d_un.d_ptr;
            break;
        case DT_STRSZ:
            strtab_size = dyn[i].d_un.d_val;
            break;
        case DT_SONAME:
            soname_index = (int) dyn[i].d_un.d_val;
            break;
        case DT_NEEDED:
            if (needed_total < SR_MAX_DEPS && needed_total < max_needed) {
                needed_index[needed_total++] = (int) dyn[i].d_un.d_val;
            }
            break;
        default:
            break;
        }
    }
    if (strtab_addr == 0 || strtab_size == 0) goto done;
    const char *strtab = sr_vaddr_to_file(map, size, phdrs, eh->e_phnum, strtab_addr);
    if (strtab == NULL) goto done;

    if (soname_index >= 0 && (uint64_t) soname_index < strtab_size) {
        sr_basename(strtab + soname_index, soname, soname_size);
    }
    for (int i = 0; i < needed_total; i++) {
        int idx = needed_index[i];
        if (idx < 0 || (uint64_t) idx >= strtab_size) continue;
        sr_basename(strtab + idx, needed[*needed_count], SR_MAX_NAME);
        (*needed_count)++;
    }
    result = 0;

done:
    munmap(raw, size);
    return result;
}

static int sr_find_provider(const SrElfLib *libs, int count, const char *name) {
    for (int i = 0; i < count; i++) {
        if (libs[i].soname[0] != '\0' && strcmp(libs[i].soname, name) == 0) return i;
        if (strcmp(libs[i].file, name) == 0) return i;
    }
    return -1;
}

static int sr_same_library(const SrElfLib *a, const SrElfLib *b) {
    if (a->soname[0] != '\0' && b->soname[0] != '\0' &&
        strcmp(a->soname, b->soname) == 0) {
        return 1;
    }
    return strcmp(a->file, b->file) == 0;
}

// Bibliotecas cuya carga debe decidir el juego (o el perfil gráfico) cuando el
// entorno ya está aplicado. Precargarlas aquí las deja inicializadas con el
// entorno del launcher (LIBGL_ES/MESA_LOADER_DRIVER_OVERRIDE todavía sin
// fijar), mezcla versiones entre natives/ y natives34/ (liblwjgl 3.3.3 en
// caliente para 26.x) y fuerza backends que la GPU no soporta (Turnip sin
// libcutils, OpenAL/SDL sin dispositivo). LWJGL, SDL y libpojavexec las abren
// por demanda (MobileGlues mediante la ruta absoluta de POJAVEXEC_EGL).
//
// libOSMesa y libfreetype son la excepción: no son módulos de LWJGL/SDL, sino
// dependencias que se buscan por nombre y no por ruta. libpojavexec hace
// dlopen("libOSMesa.so") y el SONAME del asset ya está corregido a ese mismo
// nombre, así que precargarla por ruta absoluta registra el handle y el
// dlopen de pojavexec lo reutiliza aunque Android ignore LD_LIBRARY_PATH.
// libfontmanager necesita libfreetype.so del mismo modo; sin ella, AWT no
// puede cargar las fuentes y el juego pierde el informe de crash.
static int sr_skip_preload(const char *name) {
    static const char *prefixes[] = {
        "liblwjgl", "libgl4es", "libEGL", "libGLES",
        "libopenal", "libSDL", "libshaderc", "libspirv-cross",
        "libvulkan_freedreno", "libmobileglues",
    };
    for (size_t i = 0; i < sizeof(prefixes) / sizeof(prefixes[0]); i++) {
        if (strncmp(name, prefixes[i], strlen(prefixes[i])) == 0) return 1;
    }
    return 0;
}

// Recorre las carpetas recibidas (separadas por ':'), que jreLibraryDirs ya
// devuelve aplanadas de forma recursiva, y recoge todos los .so con sus
// dependencias. libpojavexec queda fuera porque sr_load_engine() lo carga
// antes y no debe duplicarse.
static SrElfLib *sr_collect_libs(const char *libsDir, int *out_count, int *out_skipped) {
    if (libsDir == NULL) return NULL;
    SrElfLib *libs = calloc(SR_MAX_LIBS, sizeof(SrElfLib));
    if (libs == NULL) return NULL;
    int count = 0;
    int skipped = 0;

    char copy[4096];
    strncpy(copy, libsDir, sizeof(copy) - 1);
    copy[sizeof(copy) - 1] = '\0';
    char *save = NULL;
    for (char *dir = strtok_r(copy, ":", &save); dir != NULL;
         dir = strtok_r(NULL, ":", &save)) {
        DIR *d = opendir(dir);
        if (d == NULL) continue;
        struct dirent *entry;
        while ((entry = readdir(d)) != NULL) {
            const char *name = entry->d_name;
            size_t len = strlen(name);
            if (len < 4 || strcmp(name + len - 3, ".so") != 0) continue;
            if (strcmp(name, "libpojavexec.so") == 0) continue;
            if (sr_skip_preload(name)) {
                skipped++;
                continue;
            }
            if (count >= SR_MAX_LIBS) {
                fprintf(stderr, "StepRuntime: AVISO: más de %d bibliotecas en %s; se ignoran las restantes\n",
                        SR_MAX_LIBS, libsDir);
                break;
            }
            SrElfLib candidate;
            memset(&candidate, 0, sizeof(candidate));
            snprintf(candidate.path, sizeof(candidate.path), "%s/%s", dir, name);
            snprintf(candidate.file, sizeof(candidate.file), "%s", name);
            if (sr_elf_dependencies(candidate.path, candidate.soname,
                                    sizeof(candidate.soname), candidate.needed,
                                    SR_MAX_DEPS, &candidate.needed_count) == 0) {
                candidate.parsed = 1;
                if (candidate.soname[0] == '\0') {
                    snprintf(candidate.soname, sizeof(candidate.soname), "%s", candidate.file);
                }
            } else {
                snprintf(candidate.soname, sizeof(candidate.soname), "%s", candidate.file);
                fprintf(stderr, "StepRuntime: AVISO: no se pudo leer ELF de %s; se cargará al final\n",
                        candidate.path);
            }
            int duplicate = 0;
            for (int i = 0; i < count; i++) {
                if (sr_same_library(&candidate, &libs[i])) {
                    duplicate = 1;
                    break;
                }
            }
            if (duplicate) continue;
            libs[count++] = candidate;
        }
        closedir(d);
    }
    *out_count = count;
    if (out_skipped != NULL) *out_skipped = skipped;
    return libs;
}

static void sr_load_elf(SrElfLib *libs, int count, int index) {
    SrElfLib *lib = &libs[index];
    if (lib->loaded || lib->visiting) return;
    lib->visiting = 1;
    for (int i = 0; i < lib->needed_count; i++) {
        int provider = sr_find_provider(libs, count, lib->needed[i]);
        if (provider >= 0 && provider != index) {
            sr_load_elf(libs, count, provider);
        }
    }
    lib->visiting = 0;
    if (lib->loaded) return;

    void *handle = dlopen(lib->path, RTLD_LAZY | RTLD_GLOBAL);
    if (handle != NULL) {
        lib->loaded = 1;
        lib->failed = 0;
        fprintf(stderr, "StepRuntime: base cargada %s\n", lib->file);
    } else {
        lib->failed = 1;
        fprintf(stderr, "StepRuntime: NO se pudo precargar %s: %s\n", lib->file, dlerror());
    }
}

// Precarga en orden de dependencias. Si alguna biblioteca falla por un NEEDED
// externo que no está en el JRE (p. ej. libcutils de Turnip), se registra y se
// sigue: el resto de la VM no depende de ella.
static void sr_preload_auto(const char *libsDir) {
    if (libsDir == NULL) return;
    int count = 0;
    int skipped = 0;
    SrElfLib *libs = sr_collect_libs(libsDir, &count, &skipped);
    if (libs == NULL) {
        fprintf(stderr, "StepRuntime: AVISO: sin memoria para precargar %s\n", libsDir);
        return;
    }
    for (int i = 0; i < count; i++) {
        sr_load_elf(libs, count, i);
    }
    // Segunda pasada para grupos con ciclos o dependencias que aparecieron
    // tarde; solo se reintenta lo que aún no está cargado.
    for (int pass = 0; pass < 2; pass++) {
        int remaining = 0;
        for (int i = 0; i < count; i++) {
            if (libs[i].loaded) continue;
            remaining++;
            sr_load_elf(libs, count, i);
        }
        if (remaining == 0) break;
    }
    int loaded = 0;
    for (int i = 0; i < count; i++) {
        if (libs[i].loaded) loaded++;
    }
    fprintf(stderr, "StepRuntime: precarga automática: %d/%d bibliotecas cargadas de %s (%d de render/entrada omitidas)\n",
            loaded, count, libsDir, skipped);
    free(libs);
}

// libpojavexec.so exporta linker_ns_load(): crea el namespace de driver y lo
// enlaza con los namespaces de la app, que es lo que permite resolver
// libnet.so desde el classloader namespace (clns-N) de ART. Se carga ANTES
// que las bibliotecas del JRE para que el namespace exista cuando se
// resuelvan sus dependencias.
static void sr_load_engine(const char *libsDir, const char *pojavexecPath) {
    if (pojavexecPath == NULL || libsDir == NULL) return;
    void *bridge = dlopen(pojavexecPath, RTLD_LAZY | RTLD_GLOBAL);
    if (bridge == NULL) {
        fprintf(stderr, "StepRuntime: no se pudo cargar %s: %s\n", pojavexecPath, dlerror());
        return;
    }
    typedef int (*NsLoadFn)(const char *);
    NsLoadFn nsLoad = (NsLoadFn) dlsym(bridge, "linker_ns_load");
    if (nsLoad == NULL) {
        fprintf(stderr, "StepRuntime: linker_ns_load no exportado\n");
        return;
    }
    int ok = nsLoad(libsDir);
    fprintf(stderr, "StepRuntime: linker_ns_load(%s) = %d\n", libsDir, ok);
}

// En Android 15 android_update_LD_LIBRARY_PATH no está en RTLD_DEFAULT: hay
// que abrir libdl.so (y libc.so como respaldo) exactamente como hace Pojav.
// Se prueban los dos nombres que usan las versiones de bionic (el público y
// el interno del loader); si ninguno existe, la precarga ELF es la que manda.
static void sr_update_linker_path(const char *libsDir) {
    if (libsDir == NULL) return;
    void *hook = NULL;
    void *dl = dlopen("libdl.so", RTLD_LAZY);
    if (dl != NULL) {
        hook = dlsym(dl, "android_update_LD_LIBRARY_PATH");
        if (hook == NULL) hook = dlsym(dl, "__loader_android_update_LD_LIBRARY_PATH");
    }
    if (hook == NULL) {
        void *libc = dlopen("libc.so", RTLD_LAZY);
        if (libc != NULL) {
            hook = dlsym(libc, "android_update_LD_LIBRARY_PATH");
            if (hook == NULL) hook = dlsym(libc, "__loader_android_update_LD_LIBRARY_PATH");
        }
    }
    if (hook != NULL) {
        ((void (*)(const char *)) hook)(libsDir);
        fprintf(stderr, "StepRuntime: LD_LIBRARY_PATH del linker actualizado: %s\n", libsDir);
    } else {
        fprintf(stderr, "StepRuntime: AVISO: android_update_LD_LIBRARY_PATH no disponible (se usa la precarga ELF)\n");
    }
}

// El entorno nativo se prepara una sola vez por conjunto de rutas: la precarga
// (al pulsar Jugar) y el lanzamiento usan las mismas rutas, y repetir
// linker_ns_load crearía un namespace duplicado. Si el usuario cambia de Java
// tras un lanzamiento fallido, las rutas cambian y se vuelve a preparar.
static char sr_environment_libs[4096] = {0};

static int sr_environment_matches(const char *libsDir) {
    return libsDir != NULL && sr_environment_libs[0] != '\0' &&
           strcmp(sr_environment_libs, libsDir) == 0;
}

static void sr_prepare_java_environment(const char *libsDir, const char *pojavexecPath) {
    if (sr_environment_matches(libsDir)) return;
    sr_preload_cxx_runtime(libsDir);
    sr_update_linker_path(libsDir);
    sr_load_engine(libsDir, pojavexecPath);
    sr_preload_auto(libsDir);
    if (libsDir != NULL) {
        strncpy(sr_environment_libs, libsDir, sizeof(sr_environment_libs) - 1);
        sr_environment_libs[sizeof(sr_environment_libs) - 1] = '\0';
    }
}

// Precarga el entorno del JRE y comprueba que libjli/JLI_Launch se pueden
// resolver. Se ejecuta mientras el lanzador extrae nativos, antes de que
// arranque el juego; así el arranque no paga ese I/O y los fallos aparecen
// antes de crear la Surface.
static int sr_warm_java_environment(const char *libsDir, const char *jliPath,
                                    const char *pojavexecPath) {
    sr_prepare_java_environment(libsDir, pojavexecPath);
    void *handle = (jliPath != NULL) ? dlopen(jliPath, RTLD_LAZY | RTLD_GLOBAL) : NULL;
    if (handle == NULL) handle = dlopen("libjli.so", RTLD_LAZY | RTLD_GLOBAL);
    if (handle == NULL) {
        fprintf(stderr, "StepRuntime: precarga: dlopen libjli.so: %s\n", dlerror());
        return 2;
    }
    if (dlsym(handle, "JLI_Launch") == NULL) {
        fprintf(stderr, "StepRuntime: precarga: dlsym JLI_Launch: %s\n", dlerror());
        return 3;
    }
    return 0;
}

static int sr_launch_jvm_direct(int argc, char **argv, int redirectFd,
                                const char *jliPath, const char *libsDir,
                                const char *pojavexecPath, const char *workDir) {
    int savedOut = -1, savedErr = -1;
    if (redirectFd >= 0) {
        // La salida se entrega a un pipe que Go lee y clasifica: el XML de
        // log4j se limpia para el registro del juego y la salida nativa se
        // separa al .jvm.log. Los descriptores originales se restauran al
        // volver de JLI_Launch.
        savedOut = dup(1);
        savedErr = dup(2);
        dup2(redirectFd, 1);
        dup2(redirectFd, 2);
    }
    // La JVM hereda el cwd del proceso del launcher (que en Android es "/").
    // Log4j y el juego resuelven rutas relativas (logs/latest.log, opciones)
    // contra el cwd real, no contra user.dir, así que hay que entrar en el
    // directorio de la instancia antes de JLI_Launch y restaurar el anterior
    // al volver para no alterar al resto del launcher.
    char previousDir[4096] = {0};
    int changedDir = 0;
    if (workDir != NULL && workDir[0] != '\0' &&
        getcwd(previousDir, sizeof(previousDir)) != NULL) {
        if (chdir(workDir) == 0) {
            changedDir = 1;
        } else {
            fprintf(stderr, "StepRuntime: no se pudo entrar en %s: %s\n",
                    workDir, strerror(errno));
        }
    }
    sr_prepare_java_environment(libsDir, pojavexecPath);
    void *handle = (jliPath != NULL) ? dlopen(jliPath, RTLD_LAZY | RTLD_GLOBAL) : NULL;
    if (handle == NULL) handle = dlopen("libjli.so", RTLD_LAZY | RTLD_GLOBAL);
    int code;
    if (handle == NULL) {
        fprintf(stderr, "StepRuntime: dlopen libjli.so: %s\n", dlerror());
        code = 120;
    } else {
        SrJliLaunch *launch = (SrJliLaunch *) dlsym(handle, "JLI_Launch");
        if (launch == NULL) {
            fprintf(stderr, "StepRuntime: dlsym JLI_Launch: %s\n", dlerror());
            code = 121;
        } else {
            sr_jvm_created = 1;
            code = launch(argc, argv, 0, NULL, 0, NULL,
                          "1.8.0-internal", "1.8", "java", "openjdk", 0, 1, 0, 0);
        }
    }
    fflush(stdout);
    fflush(stderr);
    if (changedDir && previousDir[0] != '\0') {
        if (chdir(previousDir) != 0) {
            fprintf(stderr, "StepRuntime: no se pudo restaurar el directorio %s: %s\n",
                    previousDir, strerror(errno));
        }
    }
    if (savedOut >= 0) { dup2(savedOut, 1); close(savedOut); }
    if (savedErr >= 0) { dup2(savedErr, 2); close(savedErr); }
    return code;
}
*/
import "C"

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
	"unsafe"
)

// findPojavexec localiza libpojavexec.so dentro de los directorios de
// bibliotecas del JRE y del motor.
func findPojavexec(libsDir string) string {
	for _, dir := range strings.Split(libsDir, ":") {
		candidate := filepath.Join(dir, "libpojavexec.so")
		if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
			return candidate
		}
	}
	return ""
}

// StepRuntimeJVMCreated indica si JLI_Launch ya creó una JVM en este proceso.
// Android impone una sola JVM por proceso, así que cuando es true una nueva
// partida necesita un proceso nuevo (ver research/analisis/una-jvm-por-proceso.md).
func StepRuntimeJVMCreated() bool {
	return C.sr_jvm_created_flag() != 0
}

// WarmStepRuntimeJava precarga el entorno nativo del JRE (linker namespace,
// libpojavexec, libjli y dependencias) mientras el lanzador todavía está
// extrayendo nativos. No crea la JVM: solo deja las bibliotecas cargadas y
// comprueba que JLI_Launch se puede resolver, de modo que el arranque real no
// pague ese I/O y los fallos aparezcan antes de crear la Surface.
func WarmStepRuntimeJava(javaPath, nativesDir string) error {
	if javaPath == "" {
		return errors.New("ruta de Java vacía")
	}
	jreHome := filepath.Dir(filepath.Dir(javaPath))
	dirs := jreLibraryDirs(jreHome)
	if len(dirs) == 0 {
		return fmt.Errorf("el Java no tiene bibliotecas en %s", jreHome)
	}
	libsDir := strings.Join(dirs, ":")
	if nativesDir != "" {
		libsDir += ":" + nativesDir
	}
	jliPath := locateJli(jreHome)
	if jliPath == "" {
		return fmt.Errorf("no se encontró libjli.so en %s", jreHome)
	}
	pojavexecPath := findPojavexec(libsDir)
	if pojavexecPath == "" {
		return fmt.Errorf("no se encontró libpojavexec.so en %s", libsDir)
	}
	cLibs := C.CString(libsDir)
	cJli := C.CString(jliPath)
	cPoj := C.CString(pojavexecPath)
	code := int(C.sr_warm_java_environment(cLibs, cJli, cPoj))
	C.free(unsafe.Pointer(cLibs))
	C.free(unsafe.Pointer(cJli))
	C.free(unsafe.Pointer(cPoj))
	if code != 0 {
		return fmt.Errorf("precarga del motor falló (código %d)", code)
	}
	return nil
}

// launchStepRuntimeJVM lanza Minecraft en un hijo creado con fork + JLI_Launch.
// Devuelve el PID para que el launcher pueda usar cmd.Wait() y KillTree igual
// que con un proceso creado por exec.Command.
func launchStepRuntimeJVM(javaPath string, jvmArgs, gameArgs []string,
	workDir, libsDir, jliPath, pojavexecPath string, extraEnv map[string]string, redirect *os.File) (int, error) {
	closeRedirect := func() {
		if redirect != nil {
			_ = redirect.Close()
		}
	}
	if len(jvmArgs)+len(gameArgs)+1 > 512 {
		closeRedirect()
		return 0, errors.New("demasiados argumentos para la JVM")
	}

	// Limpia las variables de Mesa/NVIDIA que el launcher fija para escritorio.
	for _, key := range []string{
		"DRI_PRIME", "__NV_PRIME_RENDER_OFFLOAD", "__VK_LAYER_NV_optimus",
		"__GLX_VENDOR_LIBRARY_NAME", "LIBGL_ALWAYS_SOFTWARE",
		"MESA_SHADER_CACHE_MAX_SIZE", "MESA_DISK_CACHE_SINGLE_FILE",
		"mesa_glthread", "vblank_mode", "__GL_SYNC_TO_VBLANK",
		"MESA_VK_WSI_PRESENT_MODE",
	} {
		_ = os.Unsetenv(key)
	}
	for key, value := range extraEnv {
		_ = os.Setenv(key, value)
	}
	// NO se pone LD_LIBRARY_PATH como variable de entorno: JLI interpreta que
	// debe re-ejecutar el binario "java" para aplicarla y Android bloquea ese
	// execve. El namespace del linker se actualiza en C con
	// android_update_LD_LIBRARY_PATH, que es lo que necesita dlopen.
	_ = libsDir

	all := make([]string, 0, len(jvmArgs)+len(gameArgs)+2)
	all = append(all, javaPath)
	all = append(all, jvmArgs...)
	all = append(all, gameArgs...)

	// La JVM corre DENTRO del proceso (como Pojav), no en un hijo fork() de Go:
	// ese era el origen del fallo del ensamblador AArch64 al crear la VM.
	// Un proceso auxiliar mantiene un PID real para cmd.Wait()/KillTree y,
	// además, transporta el código de salida de JLI_Launch: lee un número por
	// stdin y sale con ese mismo código. Así el launcher lee el código real de
	// la JVM en vez del de un proceso asesinado, sin dos Wait() compitiendo.
	helper := exec.Command("/system/bin/sh", "-c", `read code; exit "${code:-1}"`)
	helperStdin, err := helper.StdinPipe()
	if err != nil {
		closeRedirect()
		return 0, fmt.Errorf("no se pudo preparar el proceso auxiliar: %w", err)
	}
	if err := helper.Start(); err != nil {
		closeRedirect()
		return 0, fmt.Errorf("no se pudo crear el proceso auxiliar: %w", err)
	}

	// El canal avisa si la JVM devuelve el control antes de tiempo. Un
	// lanzamiento correcto no vuelve hasta que el juego termina, así que
	// recibir un valor dentro de la ventana de arranque es siempre un fallo
	// (por ejemplo, dlopen de libjli.so).
	launchDone := make(chan int, 1)

	go func() {
		defer closeRedirect()
		cStrings := make([]*C.char, len(all))
		for i, arg := range all {
			cStrings[i] = C.CString(arg)
		}
		redirectFd := C.int(-1)
		if redirect != nil {
			redirectFd = C.int(int(redirect.Fd()))
		}
		cJli := C.CString(jliPath)
		cLibs := C.CString(libsDir)
		cWork := C.CString(workDir)
		cPoj := C.CString(pojavexecPath)

		code := int(C.sr_launch_jvm_direct(C.int(len(all)), &cStrings[0], redirectFd, cJli, cLibs, cPoj, cWork))
		// El auxiliar hereda el código real de la JVM y sale con él para que
		// cmd.Wait() lo devuelva como código de salida del proceso.
		_, _ = fmt.Fprintf(helperStdin, "%d\n", code)
		_ = helperStdin.Close()
		launchDone <- code
		C.free(unsafe.Pointer(cPoj))

		for _, ptr := range cStrings {
			C.free(unsafe.Pointer(ptr))
		}
		C.free(unsafe.Pointer(cJli))
		C.free(unsafe.Pointer(cLibs))
		C.free(unsafe.Pointer(cWork))
	}()

	select {
	case code := <-launchDone:
		if code == 120 || code == 121 {
			// El auxiliar ya recibió el código y está saliendo; se recoge aquí
			// porque en este camino no se devuelve ningún cmd al launcher.
			_ = helper.Wait()
			return 0, fmt.Errorf("la JVM no llegó a arrancar (código %d): %s", code, jvmFailureHint(code))
		}
		// La JVM arrancó y terminó antes de la ventana de gracia (por ejemplo,
		// un crash inmediato): se devuelve el PID para que waitForExit lea el
		// código real del auxiliar y aplique el flujo normal de crash. No se
		// llama a helper.Wait() aquí: ese Wait() es el del launcher.
		return helper.Process.Pid, nil
	case <-time.After(jvmStartupGrace):
		return helper.Process.Pid, nil
	}
}

// jvmStartupGrace es la ventana en la que un fallo de arranque se considera
// tal. Cargar libjli y crear la VM tarda milisegundos; un juego real tarda
// mucho más en terminar.
const jvmStartupGrace = 2 * time.Second

// jvmFailureHint traduce los códigos que devuelve el lanzador nativo a una
// explicación útil para el usuario.
func jvmFailureHint(code int) string {
	switch code {
	case 120:
		return "no se pudo cargar libjli.so del Java elegido; comprueba que está instalado y en una carpeta accesible"
	case 121:
		return "libjli.so no exporta JLI_Launch; ese Java no sirve para Android"
	case 0:
		return "la JVM terminó nada más arrancar; revisa la salida en el registro del juego"
	}
	return "revisa la salida de la JVM en el registro del juego"
}
