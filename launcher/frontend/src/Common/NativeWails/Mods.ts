// Puente de contenido instalado (mods, shaders, paquetes…) con el backend Go.
// (Solo el gestor instalado: el navegador de Modrinth consulta su API pública.)
import * as ModsBindings from '@wailsjs/internal/App/Services/modsservice'
import { tryNative } from './Calls'

export type ModsDestination = 'global' | 'instance'

export const CONTENT_KIND_LABELS: Record<string, string> = {
  mods: 'Mods',
  resourcepacks: 'Paquetes de recursos',
  shaderpacks: 'Shaders',
  config: 'Configuración',
}

export interface InstalledContent {
  kind: string
  name: string
  title: string
  size: number
  enabled: boolean
  projectId: string
  slug: string
  modrinthTitle: string
  description: string
  categories: string[]
  modrinthLoader: string
  modrinthVersion: string
}

type RawContent = Record<string, unknown>

function toContent(raw: RawContent): InstalledContent | null {
  const name = typeof raw.name === 'string' ? raw.name : ''
  if (name === '') return null
  const categories = Array.isArray(raw.categories)
    ? raw.categories.filter((entry): entry is string => typeof entry === 'string')
    : []
  return {
    kind: typeof raw.kind === 'string' ? raw.kind : '',
    name,
    title: typeof raw.title === 'string' && raw.title !== '' ? raw.title : name,
    size: typeof raw.size === 'number' ? raw.size : 0,
    enabled: raw.enabled === true,
    projectId: typeof raw.projectId === 'string' ? raw.projectId : '',
    slug: typeof raw.slug === 'string' ? raw.slug : '',
    modrinthTitle: typeof raw.modrinthTitle === 'string' ? raw.modrinthTitle : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    categories,
    modrinthLoader: typeof raw.modrinthLoader === 'string' ? raw.modrinthLoader : '',
    modrinthVersion: typeof raw.modrinthVersion === 'string' ? raw.modrinthVersion : '',
  }
}

export async function listInstalledContent(
  destination: ModsDestination,
  instance: string,
): Promise<InstalledContent[]> {
  const clean = instance.trim()
  if (destination === 'global') {
    return listContent('global', '')
  }
  if (clean === '') return []
  return listContent('instance', clean)
}

async function listContent(destination: string, instance: string): Promise<InstalledContent[]> {
  return tryNative(async () => {
    const raw = await ModsBindings.ListInstalledContent(destination, instance)
    if (raw === null) return []
    const out: InstalledContent[] = []
    for (const entry of raw) {
      if (entry === null || entry === undefined || typeof entry !== 'object') continue
      const row = toContent(entry as unknown as RawContent)
      if (row !== null) out.push(row)
    }
    return out.sort((left, right) => left.kind.localeCompare(right.kind) || left.title.localeCompare(right.title, 'es'))
  }, [])
}

export function setInstalledContentEnabled(
  destination: ModsDestination,
  instance: string,
  kind: string,
  name: string,
  enabled: boolean,
): Promise<boolean> {
  return tryNative(
    async () => {
      await ModsBindings.SetInstalledContentEnabled(
        destination,
        destination === 'global' ? '' : instance.trim(),
        kind,
        name,
        enabled,
      )
      return true
    },
    false,
  )
}

export function moveInstalledContent(
  srcDestination: ModsDestination,
  srcInstance: string,
  kind: string,
  name: string,
  dstDestination: ModsDestination,
  dstInstance: string,
): Promise<boolean> {
  return tryNative(
    async () => {
      await ModsBindings.MoveInstalledContent(
        srcDestination,
        srcDestination === 'global' ? '' : srcInstance.trim(),
        kind,
        name,
        dstDestination,
        dstDestination === 'global' ? '' : dstInstance.trim(),
      )
      return true
    },
    false,
  )
}

export function copyInstalledContent(
  srcDestination: ModsDestination,
  srcInstance: string,
  kind: string,
  name: string,
  dstDestination: ModsDestination,
  dstInstance: string,
): Promise<boolean> {
  return tryNative(
    async () => {
      await ModsBindings.CopyInstalledContent(
        srcDestination,
        srcDestination === 'global' ? '' : srcInstance.trim(),
        kind,
        name,
        dstDestination,
        dstDestination === 'global' ? '' : dstInstance.trim(),
      )
      return true
    },
    false,
  )
}

export function deleteInstalledContent(
  destination: ModsDestination,
  instance: string,
  kind: string,
  name: string,
): Promise<boolean> {
  return tryNative(
    async () => {
      await ModsBindings.DeleteInstalledContent(
        destination,
        destination === 'global' ? '' : instance.trim(),
        kind,
        name,
      )
      return true
    },
    false,
  )
}

export function revealInstalledContent(
  destination: ModsDestination,
  instance: string,
  kind: string,
  name: string,
): Promise<boolean> {
  return tryNative(
    async () => {
      await ModsBindings.RevealInstalledContent(
        destination,
        destination === 'global' ? '' : instance.trim(),
        kind,
        name,
      )
      return true
    },
    false,
  )
}

export function getContentIcon(
  destination: ModsDestination,
  instance: string,
  kind: string,
  name: string,
): Promise<string> {
  return tryNative(
    async () => {
      return await ModsBindings.GetContentIcon(
        destination,
        destination === 'global' ? '' : instance.trim(),
        kind,
        name,
      )
    },
    '',
  )
}

export interface ModrinthInstallRequest {
  projectType: string
  title: string
  fileUrl: string
  fileName: string
  fileSize: number
  hashSha1?: string
  hashSha512?: string
  iconUrl?: string
  projectId?: string
  slug?: string
  description?: string
  categories?: string[]
  modrinthLoader?: string
  modrinthVersion?: string
  destination: ModsDestination
  instance?: string
}

export interface ModrinthInstallResult {
  sessionId: string
  status: string
}

// Instala un archivo de Modrinth en el juego global o en una instancia.
// No bloquea: el progreso llega con los eventos modcontent_* (sesionId).
export function installModContent(
  request: ModrinthInstallRequest,
): Promise<ModrinthInstallResult> {
  return tryNative(
    async () => {
      const result = await ModsBindings.InstallModContent({
        projectType: request.projectType,
        title: request.title,
        fileUrl: request.fileUrl,
        fileName: request.fileName,
        fileSize: request.fileSize,
        hashSha1: request.hashSha1 ?? '',
        hashSha512: request.hashSha512 ?? '',
        iconUrl: request.iconUrl ?? '',
        projectId: request.projectId ?? '',
        slug: request.slug ?? '',
        description: request.description ?? '',
        categories: request.categories ?? [],
        modrinthLoader: request.modrinthLoader ?? '',
        modrinthVersion: request.modrinthVersion ?? '',
        destination: request.destination,
        instance: request.destination === 'global' ? '' : request.instance?.trim() ?? '',
      })
      return {
        sessionId: typeof result?.sessionId === 'string' ? result.sessionId : '',
        status: typeof result?.status === 'string' ? result.status : 'ok',
      }
    },
    { sessionId: '', status: 'offline' },
  )
}

export interface ModInfoGalleryRequest {
  title: string
  description: string
  featured: boolean
  created: string
  url: string
}

export interface ModInfoSaveRequest {
  projectId: string
  slug: string
  title: string
  summary: string
  body: string
  category: string
  type: string
  loaders: string[]
  gameVersions: string[]
  categories: string[]
  downloads: number
  followers: number
  licenseName: string
  licenseUrl: string
  published: string
  updated: string
  clientSide: string
  serverSide: string
  sourceUrl: string
  issuesUrl: string
  wikiUrl: string
  discordUrl: string
  modrinthLoader: string
  modrinthVersion: string
  iconUrl: string
  gallery: ModInfoGalleryRequest[]
}

export function saveModInfo(request: ModInfoSaveRequest): Promise<boolean> {
  return tryNative(async () => {
    await ModsBindings.SaveModInfo({
      projectId: request.projectId,
      slug: request.slug,
      title: request.title,
      summary: request.summary,
      body: request.body,
      category: request.category,
      type: request.type,
      loaders: request.loaders ?? [],
      gameVersions: request.gameVersions ?? [],
      categories: request.categories ?? [],
      downloads: request.downloads ?? 0,
      followers: request.followers ?? 0,
      licenseName: request.licenseName ?? '',
      licenseUrl: request.licenseUrl ?? '',
      published: request.published ?? '',
      updated: request.updated ?? '',
      clientSide: request.clientSide ?? '',
      serverSide: request.serverSide ?? '',
      sourceUrl: request.sourceUrl ?? '',
      issuesUrl: request.issuesUrl ?? '',
      wikiUrl: request.wikiUrl ?? '',
      discordUrl: request.discordUrl ?? '',
      modrinthLoader: request.modrinthLoader ?? '',
      modrinthVersion: request.modrinthVersion ?? '',
      iconUrl: request.iconUrl ?? '',
      gallery: (request.gallery ?? []).map((image) => ({
        title: image.title ?? '',
        description: image.description ?? '',
        featured: image.featured ?? false,
        created: image.created ?? '',
        url: image.url,
      })),
    })
    return true
  }, false)
}

export interface ModpackInstallRequest {
  title: string
  fileUrl: string
  fileName: string
  fileSize: number
  hashSha1?: string
  hashSha512?: string
  destination: ModsDestination | 'new'
  instance?: string
  instanceName?: string
  iconUrl?: string
}

export function installModpack(request: ModpackInstallRequest): Promise<ModrinthInstallResult> {
  return tryNative(async () => {
    const result = await ModsBindings.InstallModpack({
      title: request.title,
      fileUrl: request.fileUrl,
      fileName: request.fileName,
      fileSize: request.fileSize,
      hashSha1: request.hashSha1 ?? '',
      hashSha512: request.hashSha512 ?? '',
      destination: request.destination,
      instance: request.instance ?? '',
      instanceName: request.instanceName ?? '',
      iconUrl: request.iconUrl ?? '',
    })
    return {
      sessionId: typeof result?.sessionId === 'string' ? result.sessionId : '',
      status: typeof result?.status === 'string' ? result.status : 'ok',
    }
  }, { sessionId: '', status: 'offline' })
}

export async function getContentIconData(
  destination: ModsDestination,
  instance: string,
  kind: string,
  name: string,
): Promise<string> {
  return tryNative(
    async () => {
      return await ModsBindings.GetContentIconData(
        destination,
        destination === 'global' ? '' : instance.trim(),
        kind,
        name,
      )
    },
    '',
  )
}
