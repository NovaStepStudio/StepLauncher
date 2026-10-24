# Primeros pasos

> Tu primera versión global o tu primera instancia, tu primer lanzamiento y dónde está cada cosa, sin tecnicismos innecesarios.

## La idea en 30 segundos

StepLauncher tiene **dos formas de jugar**. El modo **global** es el menú principal: descargás versiones de Minecraft y las ejecutás directo, como el `.minecraft` de toda la vida. Las **instancias**, en cambio, son perfiles aislados para cuando querés separar cosas (mods, servidores, pruebas): cada una vive en su propia carpeta y nada de lo que pasa adentro toca al global ni a las demás instancias.

Si es tu primer día: empezá en **global** con una versión estable. Cuando quieras mods o un perfil separado, creá una **instancia**.

## Opción A: jugar en global

1. Abrí StepLauncher.
2. En el menú principal andá a **versiones**, elegí la última estable y descargala (se baja de la infraestructura oficial de Mojang; una versión liviana ronda los 350-450 MB y una reciente puede llegar a casi 1 GB).
3. Elegí tu **cuenta**: modo offline u online con Yggdrasil (detalle en Cuentas y Yggdrasil).
4. Presioná **Jugar**.

La primera vez tarda más: descarga archivos, verifica y arma el lanzamiento. Las siguientes abren mucho más rápido.

## Opción B: crear tu primera instancia

1. Abrí StepLauncher y andá a la sección de **Instancias**.
2. Elegí **Crear / Nueva instancia** y ponle un nombre claro, por ejemplo `Vanilla 1.21` o `Supervivencia con amigos`.
3. Elegí la **versión de Minecraft** (si no sabés cuál, empezá por la última estable).
4. Dejá el Java en **automático** la primera vez: el launcher usa el que corresponde a esa versión.
5. Guardá y esperá la primera descarga.

> Consejo: empezá con una instancia **vanilla** (sin mods). Cuando esa funcione, clonala y experimentá con mods en la copia.

## Lanzar y cuánta RAM usar

1. Seleccioná la versión global o la instancia.
2. Elegí tu **cuenta** y presioná **Jugar**.
3. Si el juego no abre, leé el mensaje en español que muestra el launcher: suele decir si es Java incorrecto, falta de memoria o un mod roto. No lo cierres sin leerlo.

- Vanilla: **2 a 4 GB** suele sobrar.
- Con mods o modpacks medianos: **4 a 6 GB**.
- Más RAM no siempre es mejor: asignar demasiada puede causar tirones por el recolector de basura de Java.
- Si tenés 8 GB en la PC, no asignes más de 4-5 GB al juego; el sistema y el launcher también necesitan aire.

## Dónde está cada cosa

- **Global:** equivale al `.minecraft` clásico: versiones, assets y todo lo compartido en un solo lugar.
- **Instancias:** recursos compartidos del juego en `shared` (assets, librerías, Java Runtime) y cada perfil en `instances/<Nombre de la Instancia>` (nativos, jar del juego, `saves/`, `mods/`, `config/`, `screenshots/`, `logs/`). El juego genera todo dentro de su instancia: no crea archivos fuera de ella.
- **Mundos:** en `saves/NombreDelMundo/` dentro del global o de cada instancia. Para mudar un mundo, copiá su carpeta al `saves/` de destino (versión compatible).
- **Capturas:** `screenshots/` (tecla F2 dentro del juego).
- **Logs y crashes:** el launcher los muestra y los guarda; sirven para pedir ayuda (ver Solución de problemas).

## Tu cuenta en dos frases

- **Offline:** jugás sin verificar tu identidad con nadie. Ideal para probar o jugar solo; muchos servidores online no te dejarán entrar.
- **Online (Yggdrasil):** iniciás sesión contra el servicio que elijas (StepLauncher u otro externo). Tu nombre, UUID y texturas viajan con vos y los servidores compatibles te reconocen.

Subí tu **skin y capa** desde tu panel web y se ven en 3D ahí mismo; en modo online también viajan al juego en servidores compatibles.

## Qué tocar y qué no la primera semana

**Toca con confianza:**

- Descargar versiones en global y lanzarlas.
- Crear, renombrar y clonar instancias.
- Instalar mods de Modrinth en una copia.
- Cambiar tu skin y capa desde el panel.
- Probar música y personalización.

**Mejor esperar:**

- Borrar instancias sin respaldo.
- Mezclar mods de distintas versiones de Minecraft o de modloaders incompatibles (Forge vs Fabric no se mezclan).
- Poner tu contraseña de StepLauncher en servidores Yggdrasil externos (cada servicio usa sus propios datos).
- Editar archivos internos del juego a mano sin saber qué hacen.

## Checklist de "ya estoy jugando"

- [ ] Instalé desde fuente oficial y verifiqué si hizo falta.
- [ ] Lancé una versión global y abrió el juego.
- [ ] Sé dónde están mis mundos (`saves/`).
- [ ] Probé offline y entiendo la diferencia con online.
- [ ] Hice un respaldo de mi mundo favorito.
- [ ] Sé dónde leer errores y logs en español.

Siguiente parada recomendada: [Global e instancias](./instancias) para dominar `shared`, carpetas y respaldos, y [Java](./java) para entender por qué cada versión pide su Java.
