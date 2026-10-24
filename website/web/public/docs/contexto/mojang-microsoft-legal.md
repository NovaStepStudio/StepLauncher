# Mojang, Microsoft y legalidad

> Quiénes son Mojang y Microsoft, qué dicen el EULA y los términos, y dónde queda parado StepLauncher.

## Quién es quién

- **Mojang Studios:** estudio creador de Minecraft (fundado por Markus "Notch" Persson, hoy con equipo completo en Estocolmo). Desarrolla Java Edition y Bedrock junto a socios.
- **Microsoft:** compró Mojang en 2014. Gestiona cuentas Microsoft, Realms, tienda y cumplimiento.
- **NovaStepStudio:** estudio independiente que desarrolla StepLauncher. Sin afiliación con Mojang ni Microsoft.
- **Modrinth / Forge / Fabric / Quilt / NeoForge:** proyectos comunitarios independientes con sus propias licencias y términos.

## EULA y términos, en criollo

El **EULA de Minecraft** y las **directrices de uso** dicen, en resumen:

1. **El juego se compra una vez** (licencia por cuenta oficial). Los launchers alternativos no venden ni regalan el juego.
2. **No redistribuyas archivos del juego**: cada jugador debe descargarlos de fuentes oficiales. StepLauncher los baja de Mojang, no los empaqueta.
3. **Servidores:** pueden monetizar con reglas (sin pay-to-win abusivo, sin hacer pasar contenido no oficial por oficial).
4. **Mods y clientes:** permitidos mientras no faciliten piratería ni rompan términos. Los mods son de sus autores y tienen sus licencias.
5. **Marcas:** "Minecraft" y "Mojang" son marcas registradas. Los proyectos independientes deben dejar claro que no son oficiales (por eso esta web y el launcher dicen "no afiliado").

> Esto es un resumen informativo, no asesoría legal. Los textos que valen son el EULA y los términos publicados por Mojang/Microsoft.

## Dónde queda StepLauncher

- **No vende Minecraft ni otorga licencias.** Solo automatiza lo que harías a mano: descargar de Mojang, elegir Java, lanzar con parámetros.
- **No incluye el juego.** La primera vez descarga cliente, assets y librerías desde infraestructura oficial.
- **No desbloquea premium.** La cuenta StepLauncher es una identidad Yggdrasil alternativa e independiente: los servidores que exigen Microsoft la siguen exigiendo.
- **Código abierto GPL-3.0:** podés auditar, compilar y redistribuir el launcher respetando la licencia. Los assets de Minecraft siguen siendo de Mojang/Microsoft y no se redistribuyen.
- **Sin afiliación:** "StepLauncher" no es "Minecraft", y NovaStepStudio no es Mojang ni Microsoft.

## Premium vs. alternativo, sin mitos

| | Cuenta oficial (Microsoft) | Cuenta StepLauncher (Yggdrasil alternativo) |
|---|---|---|
| Verifica con | Microsoft / Mojang | Servicio Yggdrasil elegido |
| Entra a servidores oficiales/Realms | Sí | No |
| Entra a servidores que la acepten | Según el servidor | Sí, si el servidor la acepta |
| Skins/capas oficiales | Sí | Usa sus propias texturas |
| Compra del juego | Requerida según políticas | No la otorga ni la reemplaza |

Tener una no te da la otra. Si querés jugar en servidores premium o Realms, necesitás la oficial.

## Servidores y legalidad práctica

- Si administrás un servidor, definí tu modo (online/offline, qué Yggdrasil aceptás) y publicalo claro.
- Los servidores **offline** aceptan a cualquiera: son prácticos pero más vulnerables a suplantación. Usá plugins de login o pasate a online si te importa la identidad.
- No uses marcas oficiales para hacerte pasar por Mojang/Microsoft, ni vendas contenido con sus assets como si fuera tuyo.
- Los modpacks y mods traen sus licencias: respetá créditos y redistribución.

## Privacidad y datos (resumen)

- StepLauncher guarda lo mínimo (correo, usuario, perfil, texturas, sesiones) y cada usuario solo toca lo suyo.
- Nunca se envían tus datos a Mojang/Microsoft desde el launcher.
- Podés editar y cerrar sesiones desde el panel; el borrado total se pide por GitHub.
- El detalle completo está en Privacidad y Términos de esta web.

## Enlaces oficiales que conviene guardar

- `minecraft.net` (juego oficial), `mojang.com` (estudio), `microsoft.com` (cuentas y soporte).
- `files.minecraftforge.net`, `fabricmc.net`, `quiltmc.org`, `neoforged.net` (modloaders).
- `modrinth.com` (mods, modpacks, shaders, resource packs).
- Esta web y el GitHub `NovaStepStudio/StepLauncher` (únicas fuentes del launcher).
- Sección [Desarrolladores](./desarrolladores): todos los endpoints públicos de Mojang con URLs y ejemplos.
