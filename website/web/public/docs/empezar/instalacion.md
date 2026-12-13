# Instalación

> Requisitos, descarga oficial, verificación SHA-256 e instalación en Windows, Linux y macOS, paso a paso.

## Requisitos

- **Sistema:** Windows 10/11 (64 bits), distribución Linux moderna (64 bits) o macOS reciente. Solo escritorio: no hay versión web jugable ni app de celular.
- **Internet:** necesaria para descargar el launcher, el juego, Java y los mods.
- **Espacio:** el launcher en sí es liviano (**~19 MB**). Lo que pesa es Minecraft: una versión liviana ronda los **350-450 MB** y una reciente puede llegar a **casi 1 GB** por versión, más tus mundos y mods. Dejá al menos **2 GB libres** (5 GB o más es lo cómodo si vas a tener varias versiones).
- **Java:** no necesitás instalarlo antes; el launcher descarga el Java Runtime oficial que corresponde a cada versión (vive en `shared/`). Si ya tenés Java, no molesta.
- **Windows:** necesita **WebView2** (el launcher guarda sus datos estables en su carpeta de trabajo, no en temporales versionados).
- **Linux:** puede pedir **WebKitGTK** según tu distro (si la ventana queda en blanco, es eso).
- **Cuenta:** para jugar necesitás derecho a Minecraft según las políticas de Mojang y Microsoft. La cuenta de StepLauncher es una identidad alternativa e independiente: no reemplaza la licencia oficial (ver [Cuentas y Yggdrasil](./cuentas-yggdrasil)).

## Descargar solo desde lugares oficiales

Descargá siempre desde uno de estos dos lugares, nunca desde enlaces de terceros:

- Esta web, sección **Descarga** (`/download`).
- El **GitHub oficial**: `NovaStepStudio/StepLauncher`, pestaña Releases.

Cada release trae varios archivos según el canal (estable, beta, alpha) y la plataforma, más un archivo **`CHECKSUMS-SHA256.txt`** con la huella SHA-256 de cada instalador.

| Sistema | Formatos típicos |
|---|---|
| Windows | Instalador `.exe` (amd64/arm64, NSIS/MSIX) |
| Linux | `.deb`, `.rpm`, AppImage o binario según el release |
| macOS | `.app` / `.dmg` universal (arm64 + amd64) |

Elegí siempre tu arquitectura: `amd64` (la común) o `arm64` (Apple Silicon / PCs ARM).

### Verificar la descarga (recomendado)

1. Descargá el instalador y el `CHECKSUMS-SHA256.txt` del mismo release.
2. Calculá el SHA-256 del archivo descargado:

```powershell
# Windows (PowerShell)
Get-FileHash .\steplauncher-*-windows-amd64.exe -Algorithm SHA256
```

```bash
# Linux / macOS
sha256sum steplauncher-*
```

3. Compará el resultado con la línea correspondiente del `CHECKSUMS-SHA256.txt`. Si coincide, el archivo llegó intacto y es el publicado por el proyecto.

> [!TIP]
> Las actualizaciones del launcher son **manuales**: la copia que instalaste es la que queda en tu PC hasta que bajes una versión nueva desde esta web o GitHub y la instales encima. El launcher puede avisar si salió un release, pero nunca se actualiza solo por detrás.

## Windows

1. Descargá el `.exe` de tu arquitectura (normalmente `windows-amd64`).
2. Al ejecutarlo, **SmartScreen** puede mostrar "Windows protegió su PC" con "Editor desconocido". Es un **falso positivo** por falta de firma digital y poca reputación (proyecto joven), no un virus. El análisis público en Triage y VirusTotal está explicado en el FAQ.
3. Si lo descargaste desde esta web o el GitHub oficial: clic en **Más información** y luego **Ejecutar de todas formas**.
4. Seguí el asistente, abrí StepLauncher y dejá que complete la primera configuración.

> Nunca hagas "Ejecutar de todas formas" si el archivo viene de otro lado.

## Linux

1. Descargá el paquete de tu distribución (AppImage / `.deb` / `.rpm` / `.tar.gz` según el release).
2. Si es AppImage: dale permiso de ejecución (`chmod +x *.AppImage`) y ejecutalo. Podés integrarlo a tu menú con tu herramienta favorita (AppImageLauncher, Gear Lever, etc.).
3. Si es `.tar.gz`: descomprimilo en una carpeta propia (por ejemplo `~/Apps/StepLauncher`) y ejecutá el binario.
4. Si es `.deb`/`.rpm`: instalalo con tu gestor (`apt`/`dnf`) y abrilo desde el menú.
5. En algunas distros necesitás tener **WebKitGTK** disponible porque la interfaz usa WebView. Si la ventana queda en blanco, instalá los paquetes webkit de tu distro y reintentá.

## macOS

1. Descargá el `.dmg` o `.zip` de tu arquitectura (`arm64` para Apple Silicon, `amd64` para Intel).
2. Arrastrá la app a **Aplicaciones**.
3. La primera vez, macOS puede decir que es de un "desarrollador no identificado" (Gatekeeper, el equivalente al SmartScreen de Windows). Clic derecho sobre la app → **Abrir** → **Abrir** para autorizarla una sola vez.
4. Si el sistema la bloquea igual, revisá **Ajustes → Privacidad y seguridad** y permití la apertura.

## Primera apertura

1. El launcher crea su carpeta de datos local (`launcher_config.json`, `shared/`, `instances/`, `cache/`, `logs/`).
2. Elige valores sanos por vos: RAM a la mitad de tu equipo (entre 2 y 8 GB), paleta oscura, presencia en Discord activa.
3. Revisá la pantalla principal: versiones globales, instancias y tu cuenta.
4. Descargá tu primera versión en modo **global** o creá tu primera **instancia** (ver [Primeros pasos](./primeros-pasos)) antes de tocar opciones avanzadas.
5. Si venís de otro launcher, **no copies carpetas a ciegas**: es más seguro crear instancias nuevas e importar tus mundos uno por uno.

Cómo está organizado por dentro (motor, servicios, config única) está en [Por dentro](./arquitectura).

## Actualizar

- El launcher avisa cuando hay una versión nueva y enlaza al release correspondiente.
- Para actualizar, descargá la versión nueva desde esta web o GitHub e instalala encima: tus instancias y mundos se conservan.
- Los canales **beta** y **alpha** traen lo último pero pueden romperse; si querés estabilidad, quedate en **estable**.
- Antes de actualizar, cerrá el juego y, si tenés una instancia crítica, hacé un respaldo (ver [Instancias](./instancias)).

## Desinstalar

1. Cerrá el launcher y el juego.
2. Desinstalá la app como cualquier otra (Windows: Agregar o quitar programas; Linux: borrá la carpeta/AppImage o desinstalá el paquete; macOS: arrastrá a la papelera).
3. Tus datos (instancias, mundos, logs) quedan en la carpeta de datos local hasta que la borres a mano. Si querés irte del todo, borrala después de respaldar tus mundos.

## Problemas típicos instalando

- **"Editor desconocido" / SmartScreen:** normal por falta de firma; verificá el SHA-256 y continuá solo si viene de fuente oficial.
- **Antivirus que borra el instalador:** falso positivo heurístico (`!ml` / Wacatac.B!ml en Defender). Verificá el hash, restaurá desde cuarentena y agregá una excepción solo para el archivo oficial.
- **Ventana negra o en blanco en Linux:** falta WebKitGTK o drivers gráficos. Actualizá el sistema e instalá webkit.
- **"Sin permiso" al ejecutar:** falta el bit ejecutable (`chmod +x`) o el archivo está en una carpeta sin escritura.
- **Descarga corrupta:** el SHA-256 no coincide. Borrá el archivo y descargalo de nuevo desde la fuente oficial, sin gestores de descarga raros.
