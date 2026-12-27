/**
 * Host-only Wallpaper Engine library discovery.
 *
 * The plugin never launches wallpaper64.exe and never writes to the Steam or
 * Wallpaper Engine folders. It reads Steam library metadata, project.json and
 * preview files so the client can play supported projects as a DSH background.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'

export const WALLPAPER_ENGINE_APPID = '431960'
export const WORKSHOP_APPID = 431960
export const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.m4v', '.mkv', '.mov', '.avi'])
export const PREVIEW_NAMES = ['preview.jpg', 'preview.jpeg', 'preview.png', 'preview.webp', 'preview.gif', 'preview.bmp']
export const SCENE_CANDIDATES = ['scene.pkg', 'scenes/scene.pkg', 'gifscene.pkg', 'scene.json', 'scenes/scene.json']

const exists = (file) => {
  try { return fs.statSync(file).isFile() } catch { return false }
}
const isDirectory = (dir) => {
  try { return fs.statSync(dir).isDirectory() } catch { return false }
}
const keyOf = (value) => process.platform === 'win32' ? value.toLowerCase() : value

/** Convert a project-relative Wallpaper Engine path into a safe POSIX relative path. */
export function normalizeProjectRelative(value) {
  if (typeof value !== 'string') return null
  let raw = value.trim().replace(/\\/g, '/')
  if (!raw || raw.includes('\0') || raw.startsWith('/') || /^[a-zA-Z]:/.test(raw)) return null
  const clean = raw.replace(/[?#].*$/, '')
  const normalized = path.posix.normalize(clean)
  if (normalized === '.' || normalized === '..' || normalized.startsWith('../')) return null
  return normalized.replace(/^\.\//, '')
}

/** Resolve a path below a real project directory and refuse symlink escapes. */
export async function resolveInside(root, relative) {
  const rel = normalizeProjectRelative(relative)
  if (!rel) return null
  const realRoot = await fsp.realpath(root)
  const candidate = path.resolve(realRoot, ...rel.split('/'))
  const inside = path.relative(realRoot, candidate)
  if (inside === '' || inside.startsWith('..') || path.isAbsolute(inside)) return null
  let real
  try { real = await fsp.realpath(candidate) } catch { return null }
  const relReal = path.relative(realRoot, real)
  if (relReal === '' || relReal.startsWith('..') || path.isAbsolute(relReal)) return null
  return real
}

function registryValues(key, name) {
  if (process.platform !== 'win32') return []
  try {
    const out = execFileSync('reg', ['query', key, '/v', name], {
      encoding: 'utf8', timeout: 1500, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
    })
    const line = out.split(/\r?\n/).find((entry) => entry.includes(name))
    const match = line && line.match(/REG_(?:SZ|EXPAND_SZ)\s+(.+?)\s*$/i)
    return match ? [match[1].trim()] : []
  } catch {
    return []
  }
}

function vdfPaths(file) {
  try {
    const text = fs.readFileSync(file, 'utf8')
    return [...text.matchAll(/"path"\s+"((?:\\.|[^"\\])*)"/g)].map((match) => match[1].replace(/\\\\/g, '\\'))
  } catch {
    return []
  }
}

/** Find Steam roots from the registry, common default paths, and libraryfolders.vdf. */
export function discoverSteamLibraries(env = process.env) {
  const candidates = []
  const add = (value) => {
    if (typeof value !== 'string' || !value.trim()) return
    const normalized = path.normalize(value.trim().replace(/^"|"$/g, ''))
    if (!candidates.some((entry) => keyOf(entry) === keyOf(normalized))) candidates.push(normalized)
  }

  for (const value of String(env.DSH_WALLPAPER_STEAM_ROOTS || '').split(';')) add(value)
  for (const value of registryValues('HKCU\\Software\\Valve\\Steam', 'SteamPath')) add(value)
  for (const value of registryValues('HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath')) add(value)
  for (const value of registryValues('HKLM\\SOFTWARE\\Valve\\Steam', 'InstallPath')) add(value)
  add('C:\\Program Files (x86)\\Steam')
  add('C:\\Program Files\\Steam')
  // Filesystem fallback for Steam installed on another drive. Reading the
  // registry needs a child process, which some locked-down hosts deny; a
  // bounded drive sweep still finds the installed Steam root without it.
  for (const drive of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const root = `${drive}:\\`
    if (!isDirectory(root)) continue
    for (const tail of [
      'Steam',
      'SteamLibrary',
      'Program Files (x86)\\Steam',
      'Program Files\\Steam',
      'Program Files (x86)\\SteamLibrary',
      'Program Files\\SteamLibrary',
      'Games\\Steam',
    ]) add(root + tail)
  }

  const libraries = []
  const seen = new Set()
  const consider = (value) => {
    if (!value || !isDirectory(value)) return
    const resolved = path.resolve(value)
    const key = keyOf(resolved)
    if (seen.has(key)) return
    seen.add(key)
    libraries.push(resolved)
  }
  for (const root of candidates) {
    if (!isDirectory(root)) continue
    consider(root)
    for (const vdf of [
      path.join(root, 'steamapps', 'libraryfolders.vdf'),
      path.join(root, 'config', 'libraryfolders.vdf'),
    ]) {
      for (const value of vdfPaths(vdf)) consider(value)
    }
  }
  return libraries
}

function readProjectJson(file) {
  try {
    const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
    const value = JSON.parse(text)
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

function cleanText(value, limit) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit)
}

function projectId(realDir) {
  return createHash('sha1').update(keyOf(realDir)).digest('hex').slice(0, 24)
}

function categoryOf(project, fileRel) {
  const type = typeof project.type === 'string' ? project.type.trim().toLowerCase() : ''
  const ext = fileRel ? path.posix.extname(fileRel).toLowerCase() : ''
  if (type === 'video' || VIDEO_EXTENSIONS.has(ext)) return 'video'
  if (type === 'scene' || ext === '.pkg') return 'scene'
  return 'image'
}

function firstExistingFile(dir, names) {
  for (const name of names) {
    const file = path.join(dir, name)
    if (exists(file)) return name
  }
  return ''
}

/**
 * Scan all Steam library folders for Wallpaper Engine and workshop projects.
 * Returns public items plus an internal `projects` table used by the HTTP routes.
 */
export async function scanWallpapers({ env = process.env } = {}) {
  const scannedAt = Date.now()
  const libraries = discoverSteamLibraries(env)
  const enginePaths = []
  const projectDirs = []
  const seenProjects = new Set()

  for (const library of libraries) {
    const engineDir = path.join(library, 'steamapps', 'common', 'wallpaper_engine')
    if (exists(path.join(engineDir, 'wallpaper64.exe')) || exists(path.join(engineDir, 'wallpaper32.exe'))) {
      const resolved = path.resolve(engineDir)
      if (!enginePaths.some((entry) => keyOf(entry) === keyOf(resolved))) enginePaths.push(resolved)
    }
    const roots = [
      { dir: path.join(library, 'steamapps', 'workshop', 'content', WALLPAPER_ENGINE_APPID), source: 'workshop' },
      { dir: path.join(engineDir, 'projects', 'myprojects'), source: 'local' },
      { dir: path.join(engineDir, 'projects', 'defaultprojects'), source: 'local' },
    ]
    for (const root of roots) {
      let entries
      try { entries = await fsp.readdir(root.dir, { withFileTypes: true }) } catch { continue }
      for (const entry of entries) {
        if (!entry.isDirectory()) continue
        const dir = path.join(root.dir, entry.name)
        const key = keyOf(dir)
        if (seenProjects.has(key)) continue
        seenProjects.add(key)
        projectDirs.push({ dir, source: root.source, folder: entry.name })
      }
    }
  }

  const items = []
  const projects = []
  for (const { dir, source, folder } of projectDirs) {
    const projectFile = path.join(dir, 'project.json')
    const project = readProjectJson(projectFile)
    if (!project) continue

    let realDir
    let stat
    try {
      realDir = await fsp.realpath(dir)
      stat = await fsp.stat(projectFile)
    } catch { continue }

    const fileRel = normalizeProjectRelative(project.file)
    let kind = categoryOf(project, fileRel)
    const previewRel = firstExistingFile(realDir, [
      ...(normalizeProjectRelative(project.preview) ? [normalizeProjectRelative(project.preview)] : []),
      ...PREVIEW_NAMES,
    ])
    const mediaExists = fileRel ? exists(path.join(realDir, ...fileRel.split('/'))) : false
    const sceneExists = SCENE_CANDIDATES.some((name) => exists(path.join(realDir, ...name.split('/'))))
      || (fileRel ? exists(path.join(realDir, ...fileRel.split('/'))) : false)

    if (kind === 'video' && !mediaExists) {
      kind = previewRel ? 'image' : ''
      if (!kind) continue
    }
    if (kind === 'scene' && !sceneExists) {
      kind = previewRel ? 'image' : ''
      if (!kind) continue
    }
    if (kind === 'image' && !previewRel) {
      // Web/image projects without a usable preview are intentionally omitted;
      // DSH does not run arbitrary web wallpapers as live HTML.
      continue
    }

    const id = projectId(realDir)
    const title = cleanText(project.title, 200) || folder
    const description = cleanText(project.description, 400)
    const tags = Array.isArray(project.tags)
      ? project.tags.filter((tag) => typeof tag === 'string').map((tag) => cleanText(tag, 40)).filter(Boolean).slice(0, 24)
      : []
    const contentRating = cleanText(project.contentrating, 30)
    const ext = fileRel ? path.posix.extname(fileRel).toLowerCase() : ''

    items.push({
      id,
      title,
      kind,
      source,
      projectId: folder,
      file: kind === 'video' ? fileRel : '',
      preview: previewRel,
      hasPreview: Boolean(previewRel),
      hasStill: false,
      description,
      tags,
      contentRating,
      width: Number.isFinite(Number(project.width)) ? Number(project.width) : 0,
      height: Number.isFinite(Number(project.height)) ? Number(project.height) : 0,
      videoMime: kind === 'video' && ext ? ({ '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.mov': 'video/quicktime', '.avi': 'video/x-msvideo' }[ext] || '') : '',
      updatedAt: stat.mtimeMs,
    })
    projects.push({ id, dir: realDir, kind, file: fileRel || '', preview: previewRel })
  }

  items.sort((a, b) => (b.updatedAt - a.updatedAt) || a.title.localeCompare(b.title, 'zh-Hans-CN'))
  const seenItems = new Set()
  const uniqueItems = items.filter((item) => {
    if (seenItems.has(item.id)) return false
    seenItems.add(item.id)
    return true
  })

  let error = null
  if (enginePaths.length === 0) {
    error = { code: 'ENGINE_MISSING', message: 'Wallpaper Engine was not found in the configured Steam libraries.' }
  } else if (uniqueItems.length === 0) {
    error = { code: 'NO_PROJECTS', message: 'Wallpaper Engine is installed, but no local projects were found.' }
  }

  return {
    engine: { found: enginePaths.length > 0, path: enginePaths[0] || null },
    items: uniqueItems,
    error,
    scannedAt,
    libraries,
    projects: projects.filter((project) => uniqueItems.some((item) => item.id === project.id)),
  }
}

/** Strip host-only fields before sending a scan result to the browser. */
export function publicScan(result) {
  const { projects: _projects, libraries: _libraries, ...rest } = result
  return rest
}
