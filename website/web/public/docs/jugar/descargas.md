# Descargas: rápidas, pausables y verificadas

> Cómo baja StepLauncher Minecraft e instancias: hilos configurables, pausa real, reanudación por rangos y verificación SHA1.

## La idea en 30 segundos

Descargar Minecraft no es bajar un `.zip`: son cientos de archivos (cliente, librerías, nativos, assets, Java) desde la infraestructura oficial de Mojang. StepLauncher lo hace en **paralelo, con pausa, reanudación y verificación**, y te muestra qué sección se está bajando en vivo.

Si se corta internet, pausás, cerrás la PC o te quedás sin espacio, no empezás de cero: retomás donde quedó.

## El recorrido de una descarga

1. **Manifiesto:** pide el catálogo de versiones a Mojang y lee el `version.json` de la que elegiste.
2. **Plan por secciones:** arma tareas separadas para `cliente, librerías, nativos, assets y Java`.
3. **Pre-escaneo:** revisa qué ya tenés (por tamaño), conserva los parciales `.part` y calcula lo pendiente real.
4. **Bajada paralela:** descarga en tandas con tus hilos (1 a 8, 4 por defecto).
5. **Reintento inteligente:** si una tanda falla mucho (30% o más), reintenta con la mitad de hilos en vez de insistir a lo loco.
6. **Verificación:** comprueba cada archivo por hash y re-descarga el corrupto (hasta 3 rondas).
7. **Extracción:** descomprime nativos a su carpeta y marca la versión como instalada.

Todo con velocidad suavizada, tiempo estimado y log de las últimas 100 líneas por descarga.

## Pausa, reanudación y cancelación de verdad

- **Pausar** congela la cola sin perder lo bajado.
- **Reanudar** sigue desde el `.part` con rangos HTTP (`Range`): el progreso parte del tamaño parcial, no de cero.
- **Cancelar** corta por contexto con limpieza (los estados terminales se borran solos a los 30 segundos).
- **Límite de velocidad** opcional (máximo y mínimo en Mbps) para no saturar tu red mientras jugás o estudias.

> [!TIP]
> Si un archivo falla siempre igual, no insistas a ciegas: pausá, usá **Verificar** en la instancia y dejá que re-descargue solo ese archivo corrupto.

## Verificación SHA1: tu seguro contra corruptos

Cada archivo de Mojang trae su huella **SHA1**. StepLauncher:

- Verifica por archivo y en lote paralelo.
- Borra el que no coincide y lo re-descarga.
- Te deja saltear la verificación (`skipVerify`) solo si sabés lo que hacés (no recomendado).

Los instaladores del propio launcher, en cambio, se verifican con **SHA-256** desde el `CHECKSUMS-SHA256.txt` del release (ver [Instalación](./instalacion)).

## Qué podés tocar en Ajustes > Descargas

| Opción | Qué hace | Valor sano |
|---|---|---|
| Hilos (`parallel`) | Cuántos archivos baja a la vez | 4 (1 a 8) |
| Límite Mbps | Techo y piso de velocidad | 0 = sin límite |
| Reintentos | Cuántas veces insiste por archivo | 15 |
| Espera por stall | Cuánto espera sin avance antes de reintentar | 60 s |
| Descargar Java | Si incluye el Java Runtime oficial | Activado |
| Proxy | Solo para Minecraft (el actualizador usa conexión directa) | Apagado salvo que lo necesites |
| Verificar integridad | SHA1 + reparación automática | Activado |
| Caché (TTL) | Cuánto guarda manifiestos, assets, versiones y modloaders | 24 h (48 h assets/Java) |

Hay presets `mala / normal / buena` red que ajustan hilos, reintentos y esperas de una vez. Si no sabés, dejá `normal`.

## Global vs. instancias: dos colas que no se pelean

- La cola **global** (`ver-`) baja versiones del menú principal.
- La cola de **instancias** (`inst-`) baja lo propio de cada perfil.
- **`shared/`** se reutiliza: assets, librerías y Java se bajan una vez.
- La **caché nunca se comparte** a ciegas: cada cola sabe qué es suyo.

Por eso podés descargar una snapshot en global mientras una instancia verifica la suya sin que se pisen.

## Modpacks `.mrpack`: instancia sola y bloqueada

Al instalar un modpack desde Modrinth el launcher crea **su propia instancia** en modo aprovisionamiento: queda oculta y bloqueada hasta llegar al 100%. Es a propósito: evita que abras un modpack a medio armar y corrompas el mundo.

## Errores típicos descargando

- **Se traba siempre en el mismo %:** archivo corrupto en el servidor o en tu disco. Verificá la instancia y reintentá en otro horario.
- **"Sin espacio":** cada versión pesa 350 MB a 1 GB más mundos y logs. Liberá gigas antes de culpar al launcher.
- **VPN o "acelerador":** corrompen descargas grandes. Apagalo y probá directo.
- **Proxy mal puesto:** si solo falla Minecraft pero la web anda, revisá Ajustes > Descargas > Proxy (es solo para Minecraft).
- **Antivirus que borra al terminar:** falso positivo heurístico. Verificá hash del instalador y agregá excepción puntual al archivo oficial.

Siguiente: [Lanzamiento](./lanzamiento) para ver qué pasa cuando presionás Jugar, y [Java](./java) para la tabla de qué Java pide cada versión.
