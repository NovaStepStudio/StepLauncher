// Tipos del dominio Instancias (solo interfaz, sin backend).
// Identificadores en inglés; textos visibles en español (van en la vista).

// Estado del panel (igual que el de capturas).
export type InstancesState = 'loading' | 'ready' | 'empty' | 'error'

// Vista visible del panel (lista, alta o detalle).
export type InstancesView = 'list' | 'create' | 'detail'

// Orden de la lista de instancias.
export type InstancesSort = 'name' | 'recent' | 'playtime'

// Densidad de la lista: tarjetas grandes o filas compactas.
export type InstancesLayout = 'cards' | 'rows'

// Pestañas del detalle de una instancia.
// 'settings' solo guarda el lanzamiento; la identidad y el estilo viven
// en el héroe (InstanceIdentity), así no están repartidos por el panel.
export type InstanceDetailTab = 'play' | 'versions' | 'mods' | 'shots' | 'settings' | 'more'

// Datos editables de una instancia (los campos de texto de su ficha).
// El icono y el fondo los añade el padre porque su importación va por el
// explorador; aquí solo viaja lo que se escribe a mano.
export interface InstanceIdentityDraft {
  title: string
  description: string
  group: string
  tags: string[]
  favorite: boolean
  pinned: boolean
}

// Ajustes de lanzamiento que edita el bloque de Ajustes (la versión a jugar
// la fija el padre: es lo que luego usa el botón Jugar).
export interface InstanceLaunchFields {
  javaExec: string
  minRam: number | null
  maxRam: number | null
  useOfficialJava: boolean | null
  fullscreen: boolean | null
  customResolution: boolean | null
  resWidth: number | null
  resHeight: number | null
  javaArgs: string[] | null
  gameArgs: string[] | null
  serverAddress: string
  serverPort: number | null
  detailedLogs: boolean | null
}