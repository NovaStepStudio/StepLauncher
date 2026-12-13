# Dificultad: almacenamiento y permisos

## Dónde vive `.minecraft`

En escritorio: `~/.minecraft` (o `%appdata%/.minecraft`). En Android no existe esa
ruta accesible libremente. La alternativa estándar es el directorio privado de la app:

```
/storage/emulated/0/Android/data/<package>/files/.minecraft/
├── versions/<id>/<id>.jar
├── libraries/...
├── assets/objects/<aa>/<hash>
├── runtimes/<nombre del JRE>/
└── saves/
```

Pojav usa `Tools.DIR_GAME_HOME` / `DIR_GAME_NEW` y `chdir(gameDirectory)` antes de
lanzar la JVM (`JREUtils.java:324`).

## Complicaciones

| Problema | Detalle | Mitigación |
|---|---|---|
| Scoped storage | Desde Android 11 no hay acceso libre a almacenamiento compartido | Usar `Android/data/<pkg>/files` (sin permiso) |
| `requestLegacyExternalStorage` | Ya no sirve en API 30+ | No diseñar dependiendo de él |
| Importar mundos/mods | El usuario tiene archivos en Descargas | SAF (`ACTION_OPEN_DOCUMENT`) y copia al directorio privado |
| Espacio | Client JAR + libraries + assets + JREs = varios GB | Descarga bajo demanda y caché con LRU |
| Verificación | Descargas corruptas → crash críptico | SHA1/SHA256 del JSON de versión antes de usar |
| Permisos de ejecución | Los binarios extraídos pueden no ser ejecutables | `chmod` desde el proceso de la app (Pojav tiene hook específico) |
| Rutas dentro de la JVM | `chdir` + rutas relativas esperadas por Minecraft | Fijar `gameDir` y `assetsDir` explícitamente |
| Acceso a Android/data desde PC | Limitado en Android 11+ para apps de terceros | Exportar vía SAF o compartir intent |
| Backups | `android:allowBackup` puede incluir GB de datos | Desactivar o configurar reglas |
| Edge-to-edge (API 35) | Selectores de archivos pueden quedar bajo barras | Aplicar insets |

## Regla práctica

StepRuntime debe tratar el `gameDir` como una **raíz autocontenida**: todo lo que
necesita el juego (JRE, natives, librerías, assets) vive dentro y se referencia con
rutas relativas. El único puente al exterior es SAF para importar/exportar.
