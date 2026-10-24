# Redstone y Discovery

> `redstone-launcher.mojang.com` (launcher unificado GameCore) y `client.discovery.minecraft-services.net` (configuración de servicios Bedrock).

## Redstone Launcher

Es el dominio del launcher unificado. Expone el manifiesto del producto y los manifiestos de cada paquete, con el mismo esquema que `launchermeta`:

```text
https://redstone-launcher.mojang.com/release/v2/products/launcher/<hash>/gamecore.json
https://redstone-launcher.mojang.com/release/v2/packages/<sha>/manifest.json
```

`gamecore.json` lista los componentes (`bootstrap`, `core`, etc.) con versión y `manifest.url`. Cada manifiesto de paquete lista sus objetos descargables. Todo por HTTPS sin credenciales; el `<hash>` del producto cambia con cada versión del launcher.

### Qué se puede hacer

- **Detector de updates del launcher:** comparar el `gamecore.json` actual contra el cacheado y avisar qué componente cambió.
- **Descargador de componentes:** seguir `manifest.url` y bajar cada pieza verificando hashes, igual que con `piston-data`.
- **Inventario de versiones:** registrar qué `gamecore` corresponde a cada release del launcher oficial.

## Client Discovery (Bedrock)

```text
https://client.discovery.minecraft-services.net/api/v1.0/discovery/MinecraftPE/builds/1.18.12
```

Devuelve JSON de **configuración**, no binarios: URIs de autenticación, tienda, multijugador, Realms y demás servicios, separadas por ambiente (`prod`, `staging`). Es lo que el cliente Bedrock consulta para saber a dónde conectarse.

### Qué se puede hacer

- **Inspector de servicios:** ver qué endpoints usa cada build de Bedrock sin interceptar tráfico.
- **Monitor de ambientes:** detectar cuándo `staging` trae URIs nuevas antes de que lleguen a `prod`.
- **Documentación viva:** generar una tabla de servicios por versión para tu wiki o herramienta.

> [!NOTE]
> Discovery solo cubre Bedrock (`MinecraftPE`): no hay equivalente para Java Edition, y no existe un listado estándar de builds — típicamente ya sabés tu versión objetivo y la consultás directo.

## Límites conocidos

| Punto | Detalle |
|---|---|
| Autenticación | Ninguna en ningún endpoint de esta sección |
| Rate limit | Sin límite documentado; igual, cacheá y espaciá tus polls |
| Dungeons | Juego completo por HTTP desde su manifest, sin zips con contraseña (ver [Manifiestos y binarios](./mojang-manifiestos)) |
| Bedrock PC | Metadatos por JSON, binarios solo vía Store |
| Hashes de producto | Rotan con cada release; resolvelos siempre en vivo |
