# Solución de problemas

> Cómo leer errores, dónde están los logs y qué hacer con los fallos más comunes sin reinstalar todo a ciegas.

## Regla 1: leé el mensaje

StepLauncher explica los errores **en español**. Antes de borrar nada:

1. Leé el cartel completo (dice si es Java, memoria, mod, red o cuenta).
2. Anotá tu **versión del launcher**, **versión de Minecraft**, **modloader** y **modo de cuenta**.
3. Guardá el **log** (ver abajo). Con eso, pedir ayuda es 10 veces más rápido.

## Dónde están los logs

```text
datos-de-steplauncher/
├── logs/                  # Logs del launcher, rotativos por día
├── instances/<Nombre>/
│   ├── logs/              # Logs del juego de esa instancia
│   └── crash-reports/     # Crash reports con fecha y causa
└── cache/                 # Temporales y catálogos (se puede limpiar)
```

- En el launcher, cada instancia muestra sus **logs** y su historial de errores.
- Los **crash reports** del juego quedan en `crash-reports/` de la instancia, con fecha y causa.
- Los logs del launcher (descargas con sus últimas 100 líneas, lanzamientos, sesiones) están en `logs/` con retención configurable (días y cantidad máxima).
- El juego además emite eventos `starting / started / exited / crashed / stopped`: si ves `crashed`, andá directo al crash report.
- Para pedir ayuda: pegá las últimas 50-100 líneas en un bloque de código o archivo, no como captura borrosa. Recortá tokens o contraseñas si hubiera.

> [!TIP]
> Activá **logs detallados** en Ajustes > Juego (`--log-level debug`) solo para reproducir el error y reportarlo. Para jugar normal, apagalo: es ruidoso.

## El juego no abre

1. **Java incorrecto:** `UnsupportedClassVersionError` o "requiere Java 21/17/16". Volvé Java a automático (ver [Java](./java)).
2. **Poca memoria o demasiada:** probá 2-4 GB vanilla, 4-6 GB con mods. No asignes más de la mitad de tu RAM.
3. **Mod roto:** el log nombra el `.jar`. Sacalo, buscá su variante exacta (juego + modloader + versión) e instalá dependencias (Fabric API, etc.).
4. **Descarga incompleta:** usá **Verificar** en la instancia para re-descargar lo corrupto por SHA1. Mientras verifica, la instancia se bloquea (no deja lanzar ni editar): es a propósito.
5. **Ruta manual rota ("Java not found"):** apunta a un Java desinstalado. Volvé a automático.
6. **Banderas exóticas:** si pegaste `javaArgs` de internet, sacalas y probá limpio.
7. **Antivirus:** si borra archivos al lanzar, verificá SHA-256 del instalador y agregá excepción solo al archivo oficial.

## Crashes en partida

- **Nuevo mod/shader:** desactivá lo último agregado y probá. Los shaders en GPU integrada son causa típica.
- **Sin memoria (`OutOfMemory`):** subí un poco la RAM o sacá mods pesados. Más RAM de golpe puede empeorar tirones.
- **Mundo corrupto:** probá una copia del mundo en otra instancia; si abre, mudá tus construcciones con respaldo parcial.
- **Disco lleno:** el juego necesita espacio para guardar y loguear. Liberá gigas antes de seguir.
- **Drivers viejos:** actualizá GPU, sobre todo en Linux y laptops con doble gráfica.

Cada crash queda en tu **historial de crash** con categoría y rutas de los 3 logs (launcher, Minecraft, JVM). Ver [Lanzamiento](./lanzamiento).

## No puedo entrar a un servidor

1. ¿Coincide la **versión**? ¿El **modloader y mods**? El 90% es esto.
2. ¿Coincide el **modo de cuenta** (offline vs. Yggdrasil correcto)? Si el servidor exige online y vas offline, no entrás.
3. ¿El servidor está caído o con whitelist? Probá su estado o Discord.
4. ¿UUID distinto? Si cambiaste de servicio Yggdrasil, tu inventario/rango atado al UUID anterior no viaja.
5. Mensajes como `Failed to verify username` o `Invalid session`: cerrá sesión y volvé a iniciarla, revisá hora del sistema (TLS falla con reloj desfasado) y reintentá.

## Descargas lentas o cortadas

- Probá otra red o momento del día; los archivos vienen de Mojang/Modrinth/GitHub y pueden saturarse.
- Revisá Ajustes > Descargas: preset `normal`, 4 hilos, sin proxy salvo que lo necesites (el proxy es **solo para Minecraft**).
- No uses VPNs raras ni "aceleradores": corrompen descargas grandes.
- Si un archivo falla siempre, pausá, usá **Verificar** y dejá que re-descargue solo ese parcial `.part` por rangos.
- Si la caché quedó vieja, usá **Refrescar / Eliminar caché** en Ajustes > Descargas en vez de reinstalar.

El motor completo está en [Descargas](./descargas).

## Antivirus y SmartScreen

- Son **falsos positivos** por falta de firma y heurísticas (`!ml`, Wacatac.B!ml). Verificá SHA-256, descargá solo de fuente oficial y agregá excepción puntual.
- Nunca desactives todo tu antivirus "para que ande": con excepción al archivo oficial alcanza.
- El detalle con capturas y reportes (Triage, VirusTotal) está en el FAQ.

## Respaldos: el seguro que salva

- Cerrá el juego, copiá `saves/` o la instancia a otro disco/nube, con fecha en el nombre.
- Antes de actualizar versión, modpack o Java: respaldá.
- La app además soporta respaldos `por sesión / por horas / por días`, comprimidos, por instancia.
- Probá restaurar una vez: un respaldo que nunca probaste es solo una esperanza.

## Dónde pedir ayuda

1. Releé el error y este doc + FAQ.
2. Juntá: versión del launcher, Minecraft, modloader, modo de cuenta y log relevante (50-100 líneas).
3. Pedí ayuda en **Discord** o abrí un issue en **GitHub** con esos datos.
4. No publiques contraseñas, tokens ni correos. Los errores visibles ya son genéricos en español; el detalle técnico queda en consola solo en desarrollo.
