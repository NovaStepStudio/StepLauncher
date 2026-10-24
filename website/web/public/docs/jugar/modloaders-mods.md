# Modloaders y mods con Modrinth

> Forge, Fabric, Quilt y NeoForge explicados, más cómo instalar mods, modpacks, shaders y resource packs desde Modrinth sin romper tu instancia.

## Qué es cada cosa

- **Modloader:** la capa que permite cargar mods. Una instancia usa **uno solo** a la vez.
- **Mod:** modifica o agrega contenido (mapas, bichos, tecnología, magia, rendimiento, interfaz).
- **Modpack:** colección curada de mods con configuraciones que se instalan juntos.
- **Resource pack:** cambia texturas, sonidos y modelos sin cambiar lógica.
- **Shader:** cambia la iluminación y el agua/cielo (requiere mod de shaders como Iris/Sodium + shaderpack).
- **Plugin:** es de servidores Bukkit/Paper, no de clientes con modloader. No se instalan igual.

## Los cuatro modloaders

| Modloader | Para qué brilla | Versiones típicas | Nota |
|---|---|---|---|
| **Forge** | El clásico, catálogo gigante, modpacks grandes | 1.7 – 1.21 | Pesado pero compatible con casi todo lo viejo |
| **Fabric** | Liviano, rápido, ideal para mods modernos y snapshots | 1.16 – 1.21 | Necesita **Fabric API** casi siempre |
| **Quilt** | Heredero comunitario de Fabric, compatible en gran parte | 1.18 – 1.21 | Usa **QSL** en vez de Fabric API |
| **NeoForge** | Continuación moderna de Forge | 1.20.5+ | El camino a futuro si venís de Forge |

**Reglas inquebrantables:**

1. Forge y Fabric/Quilt/NeoForge **no se mezclan** en la misma instancia.
2. Cada mod debe coincidir en **juego + modloader + versión exacta** (un mod 1.20.1-Fabric no anda en 1.21 ni en Forge).
3. Probá siempre en una **instancia clonada**.

## Modrinth integrado

StepLauncher trae **Modrinth** integrado: buscás e instalás sin salir del launcher ni tocar `.jar` a mano.

1. Abrí la instancia (ya con su modloader elegido).
2. Andá a **Mods / Explorar en Modrinth**.
3. Buscá por nombre o categoría y filtrá por **versión de Minecraft** y **modloader**.
4. Instalá. El launcher coloca el `.jar` en `mods/` y resuelve dependencias comunes (como Fabric API) cuando se puede.
5. Lanzá y probá. Si crashea, leé qué mod nombra el log: el 90% es versión equivocada.

> Descargá mods solo de Modrinth (o del sitio oficial del autor). Los "packs gratis" de sitios raros suelen traer adware o mineros.

### Dependencias que siempre faltan

- **Fabric:** casi todo pide **Fabric API** + a veces **Cloth Config** o **Mod Menu**.
- **Quilt:** pide **Quilted Fabric API (QSL)** según el mod.
- **Forge/NeoForge:** muchos piden **Kotlin for Forge**, curios o librerías del autor.
- Si el log dice `NoClassDefFoundError` o `missing dependency`, es una dependencia ausente: instalá la que nombra, en la misma versión y modloader.

## Shaders y resource packs

1. Instalá el mod de shaders correspondiente (por ejemplo **Iris + Sodium** en Fabric/NeoForge, u **Oculus** en Forge).
2. Descargá el shaderpack de Modrinth y colocalo en `shaderpacks/`.
3. Activá desde **Opciones → Video → Shaders**.
4. Los resource packs van en `resourcepacks/` y se activan en **Opciones → Resource Packs**.

Los shaders piden GPU decente: si tenés tirones, bajá render distance o desactivá sombras suaves.

## Modpacks

Un modpack es una instancia ya armada: modloader + 50-300 mods + configs. Al instalar uno:

- Respetá la **RAM recomendada** por el autor (muchos piden 6-8 GB).
- No agregues mods a un modpack sin clonar primero: rompen el equilibrio.
- Si actualizás el modpack, respaldá tus mundos: las actualizaciones pueden cambiar generación o IDs.

## Orden para no romper nada

1. Cloná la instancia sana.
2. Fijá **versión + modloader** y no los cambies más en esa copia.
3. Instalá de a **pocos mods** y probá entre tandas.
4. Si algo falla, sacá la última tanda y mirá el log: nombra al culpable.
5. Recién cuando anda, mudá tus mundos o jugá ahí.

## Errores típicos con mods

- **Crash al iniciar nombrando un mod:** versión/modloader incorrecto o dependencia ausente.
- **`Incompatible mod set`:** mezclaste Forge con Fabric o versiones distintas.
- **Mundo que no abre tras agregar mods de generación:** esos mods cambian el terreno; abrilo solo en copia.
- **Rendimiento en el piso:** demasiados mods pesados + poca RAM, o shaders en GPU integrada. Bajá distancia de render y probá Sodium/alternativas de rendimiento.
- **Mods de otra versión "casi igual":** 1.20.1 no es 1.20.4. La coincidencia debe ser exacta.
