# Minecraft: Java Edition

> Qué es Minecraft Java, cómo se organiza por versiones, qué necesitás para jugarlo y cómo encaja StepLauncher.

## Qué es Minecraft

**Minecraft** es un juego sandbox de mundos generados proceduralmente donde minás, construís, explorás y sobrevivís. La **Java Edition** es la versión original de PC (Windows, Linux, macOS), escrita en Java, famosa por sus servidores, mods, snapshots y libertad total de archivos: mundos, resource packs y capturas viven en tu disco y los podés copiar, respaldar y modificar.

Diferencias rápidas:

| | Java Edition | Bedrock |
|---|---|---|
| Lenguaje | Java | C++ |
| Plataformas | Windows, Linux, macOS | Consolas, móviles, PC (Microsoft Store) |
| Servidores | Miles, con software abierto (Vanilla, Paper, Fabric, Forge) | Realms + destacados, más cerrado |
| Mods | Modloaders + Modrinth, total libertad | Add-ons/marketplace, más limitado |
| Juego cruzado | Solo entre Java | Entre consolas/móvil/PC Bedrock |
| Launcher | Oficial u alternativos como StepLauncher | App oficial por plataforma |

StepLauncher es solo para **Java Edition**.

## Versiones: releases y snapshots

- **Release:** versión estable (por ejemplo 1.21). Para jugar en serio.
- **Snapshot:** vista previa semanal de Mojang (por ejemplo 24w13a). Para curiosear en instancias de prueba; puede corromper mundos.
- **Pre-release / Release Candidate:** pulidos previos a una release. Más estables que snapshots, pero igual de prueba.
- **Versiones viejas:** jugables, pero cada era pide su Java y sus mods de su época. No mezcles mundos entre eras sin respaldo.

Cada versión se compone de cliente + servidor + assets + librerías, descargados de la infraestructura oficial de Mojang la primera vez que la usás.

## Cómo es una partida

- **Mundos:** cada mundo es una carpeta en `saves/` con terreno, entidades, jugador e inventario. Podés copiarlos entre instancias compatibles.
- **Semillas:** el código que genera un terreno concreto. Misma semilla + misma versión = mismo terreno.
- **Modos:** Supervivencia, Creativo, Aventura, Espectador y Hardcore (muerte permanente).
- **Multijugador:** servidores públicos, privados, LAN o Realms. Cada servidor fija versión, modalidad (offline/online) y mods.
- **Realms:** servidores pagos oficiales de Mojang. Funcionan solo con autenticación oficial; la identidad Yggdrasil alternativa no entra ahí.

## Qué necesita tu PC

- **CPU y RAM:** Minecraft moderno pide CPU decente y 4+ GB de RAM total (2-4 GB para el juego). Con mods o shaders, más.
- **GPU:** integrada alcanza para vanilla con distancia moderada; shaders y modpacks pesados piden dedicada.
- **Java:** según la versión (8, 16, 17 o 21). Ver el doc de Java.
- **Disco:** SSD recomendado: los mundos cargan mucho más rápido.

## Servidores, en criollo

- **Vanilla:** el servidor oficial sin mods. Simple y estable.
- **Paper/Purpur:** optimizados con plugins (no mods de cliente). Para comunidades grandes.
- **Fabric/Forge/NeoForge/Quilt:** con mods. Cliente y servidor deben coincidir en mods.
- **Velocity/BungeeCord:** redes que conectan varios servidores.
- **Offline vs. online:** define si el servidor verifica tu identidad con un Yggdrasil. Si tu modo no coincide con el que exige el servidor, no entrás aunque todo lo demás esté bien.

## Glosario mínimo de Minecraft

- **Chunk:** porción de 16×16 bloques que el juego carga por partes.
- **Tick:** actualización lógica (20 por segundo en vanilla). Menos TPS = lag de servidor.
- **Spawn:** punto de aparición. **Seed:** semilla. **Bioma:** región climática.
- **Redstone:** "electricidad" del juego para mecanismos.
- **NBT:** formato de datos de entidades y mundos. Editarlo a mano sin saber rompe cosas.
- **Loot table / datapack:** personalización vanilla sin mods (van en `datapacks/` del mundo).
- **OP:** operador con permisos. **Whitelist:** lista de admitidos.

Siguiente: [Mojang, Microsoft y legalidad](./mojang-microsoft-legal) para entender quién hace el juego, el EULA y por qué StepLauncher no vende Minecraft.
