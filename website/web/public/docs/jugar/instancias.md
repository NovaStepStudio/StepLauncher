# Global e instancias

> Las dos formas de jugar en StepLauncher: modo global (estilo `.minecraft`) e instancias aisladas con `shared` + `instances/<Nombre>`.

## Global: el menú principal

El modo **global** es el menú principal del launcher: descargás versiones de Minecraft y las ejecutás directo, sin crear nada más. Es el equivalente al **`.minecraft`** de toda la vida: un solo lugar con tus versiones, tus mundos y tus archivos compartidos.

Úsalo cuando:

- Querés jugar vanilla rápido, sin perfiles ni mods.
- Probás una versión o snapshot por primera vez.
- Jugás siempre igual y no necesitás separar nada.

Cada versión global pesa lo suyo (una liviana ronda los 350-450 MB, una reciente puede llegar a casi 1 GB), así que descargá las que uses y borrá las que no.

## Instancias: perfiles que no se tocan entre sí

Las **instancias** son perfiles de juego aislados para separar mundos, mods, servidores o pruebas. Lo que pasa dentro de una instancia **no afecta al global ni a las demás instancias**, y el juego no crea archivos fuera de su carpeta.

Úsalas así:

- `Vanilla 1.21` → tu mundo principal, sin mods.
- `Fabric 1.20.1 + mods` → para experimentar.
- `Snapshot` → para probar lo nuevo sin arriesgar nada.
- `Servidor X` → con exactamente la versión y mods que pide ese servidor.

## Cómo se guardan: shared + instances

En disco, las instancias se dividen en dos carpetas:

```text
datos-de-steplauncher/
├── shared/                  # Recursos COMPARTIDOS del juego
│   ├── assets/              # Sonidos, texturas, idiomas
│   ├── libraries/           # Librerías de Java/Minecraft
│   └── java/                # Java Runtime por versión
└── instances/
    └── MiInstancia/         # UNA carpeta por instancia
        ├── juego.jar        # El jar de esa versión
        ├── natives/         # Nativos de esa versión
        ├── saves/           # Tus mundos
        ├── mods/            # Mods (si usa modloader)
        ├── config/          # Configuraciones
        ├── screenshots/     # Capturas (F2)
        └── logs/            # Logs y crash reports
```

- **`shared/`:** assets, librerías y Java Runtime compartidos. Se descargan una vez y todas las instancias los reutilizan (menos disco, menos espera).
- **`instances/<Nombre>/`:** nativos, jar del juego y todo lo que el juego genera (`saves/`, `mods/`, `config/`, capturas, logs). Cada instancia es dueña de lo suyo.

> [!DEV]
> Si venís de otro launcher: `shared/` equivale a lo que otros llaman recursos comunes, y cada `instances/<Nombre>/` equivale a un `.minecraft` completo pero autocontenido. Borrar una instancia es borrar su carpeta: el global y las demás ni se enteran.

## Crear y configurar una instancia

Al crear una elegís:

- **Nombre:** claro y con versión, por ejemplo `NeoForge 1.21.1`.
- **Versión:** release estable, snapshot o la que pida tu servidor. Los archivos propios (jar + nativos) se bajan de Mojang la primera vez; lo compartido se reutiliza de `shared/`.
- **Modloader:** ninguno (vanilla), Forge, Fabric, Quilt o NeoForge. Una vez elegido, instalá mods solo de ese ecosistema.
- **Java:** automático (recomendado) o manual si sabés lo que hacés. Ver el doc de Java.
- **RAM:** 2-4 GB vanilla, 4-6 GB con mods. Sin pasarse.

Podés editar todo después: cambiar RAM, Java o agregar mods no rompe la instancia, pero cambiar de versión a una muy distinta (por ejemplo 1.20 → 1.8) en el mismo perfil puede corromper mundos. Para eso existe **clonar**.

## Clonar: la forma segura de experimentar

**Clonar** duplica una instancia completa para probar sin miedo:

1. Seleccioná la instancia sana.
2. Elegí **Clonar / Duplicar**.
3. Ponle nombre de prueba, por ejemplo `Vanilla 1.21 - pruebas mods`.
4. Probá versiones, modloaders o mods en la copia. Si se rompe, la borrás y tu original sigue intacta.

Regla de oro: **antes de tocar mods, Java o versión, cloná**.

## Verificar archivos

Con el tiempo, algún archivo puede corromperse (corte de luz, disco lleno, antivirus entusiasta). **Verificar** compara los archivos de la instancia con los esperados y re-descarga lo que falte o esté mal:

- Úsalo cuando el juego crashea al iniciar sin motivo claro.
- Úsalo después de un corte de descarga.
- No borra tus mundos ni tus configuraciones: solo repara archivos del juego.

## Respaldar y restaurar

Tus mundos viven en `saves/` (global o dentro de cada instancia). Respaldar es copiar esa carpeta a otro lugar.

**Rutina mínima recomendada:**

1. Cerrá el juego (nunca copies `saves/` con el mundo abierto).
2. Copiá la carpeta del mundo a un disco externo o a la nube.
3. Nombrá el respaldo con fecha: `Supervivencia-2026-10-02`.
4. Antes de actualizar versión o modpack, respaldá.

**Restaurar** es el camino inverso: copiá el respaldo al `saves/` de destino (versión compatible) y abrí el mundo. Si Minecraft avisa que el mundo es de otra versión, no lo abras sin respaldo: la conversión puede ser irreversible.

## Global o instancia: cuándo usar cada uno

| Caso | Global | Instancia |
|---|---|---|
| Jugar vanilla rápido | Sí, directo | Innecesario |
| Probar una snapshot | Sí | O instancia de prueba |
| Mundo principal que cuidás | Posible | Sí, aislado y respaldable |
| Mods / modpacks | No | Sí, con su modloader |
| Un servidor concreto | A veces | Sí, clonada a su medida |
| Separar pruebas de lo serio | No | Sí, esa es su razón de ser |

## Snapshots y versiones viejas

- **Releases:** estables, para jugar en serio.
- **Snapshots:** vistas previas semanales de Mojang. Divertidas, pero pueden corromper mundos: úsalas en global de prueba o en instancias de prueba.
- **Versiones viejas:** funcionan, pero cada una pide su Java (las muy viejas usan Java 8). No abras un mundo moderno en una versión vieja ni viceversa sin respaldo.

## Instancias para servidores

Si jugás en un servidor, tu instancia debe coincidir con lo que pide el servidor:

- Misma **versión** de Minecraft.
- Mismo **modloader** y mismos **mods** (en servidores con mods, las listas deben coincidir).
- Mismo modo de cuenta que exige el servidor (offline u online con el Yggdrasil correspondiente).

Cuando un servidor no te deja entrar, el 90% de las veces es desajuste de versión/mods o de modo de cuenta, no un error del launcher.

## Borrar sin arrepentirse

1. Verificá que no haya mundos únicos dentro (revisá `saves/`).
2. Si hay algo valioso, respaldalo primero.
3. Borrá la versión global o la instancia desde el launcher.
4. Si liberás espacio a lo bestia, vaciá también capturas viejas (`screenshots/`) y logs acumulados. Lo de `shared/` no lo toques a mano: lo gestiona el launcher.

## Errores típicos

- **Abrir un mundo en versión incorrecta:** puede pedir conversión o corromperse. Cloná y probá en copia.
- **Mezclar Forge y Fabric:** son incompatibles. Una instancia = un modloader.
- **Mods de otra versión:** un mod de 1.20.1 no funciona en 1.21. Descargá siempre la variante exacta.
- **Quedarse sin espacio:** cada versión pesa 350 MB a 1 GB más mundos y logs. Liberá disco antes de culpar al launcher.
- **Copiar `saves/` con el juego abierto:** mundo a medio guardar = mundo roto. Cerrá primero.
- **Borrar `shared/` a mano:** rompés todas las instancias a la vez. Usá las opciones del launcher.
