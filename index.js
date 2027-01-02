/**
 * Host half of dsh-wallpaper-engine.
 *
 * It discovers Wallpaper Engine projects, exposes same-origin media endpoints,
 * and serves a small scene-player document backed by webwallgl (MIT).
 */
import { createReadStream } from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { publicScan, resolveInside, scanWallpapers } from './core.js'
import {
  changedPropertyValues,
  cleanProjectId,
  extractSceneProperties,
  normalizePropertyValues,
} from './controls.js'

export const name = 'dsh-wallpaper-engine'
export const inject = ['webServer']

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ENGINE_FILE = path.join(HERE, 'assets', 'engine', 'webwallgl.global.min.js')
const SCENE_HTML = path.join(HERE, 'assets', 'scene.html')
const ROUTE_PREFIX = '/dsh-wallpaper'
const SCAN_TTL_MS = 20_000
const SETTINGS_FILE = path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'wallpaper-engine.json')
const SETTINGS_BODY_LIMIT = 16 * 1024
const SCENE_SETTINGS_DIR = path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'wallpaper-scenes')
const SCENE_SETTINGS_BODY_LIMIT = 64 * 1024

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.pkg': 'application/octet-stream',
  '.tex': 'application/octet-stream',
  '.mdl': 'application/octet-stream',
}

function mimeFor(file) {
  return MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function parseRange(header, total) {
  if (!header) return { status: 200, start: 0, end: Math.max(0, total - 1) }
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim())
  if (!match || (match[1] === '' && match[2] === '') || total === 0) return null
  let start
  let end
  if (match[1] === '') {
    const length = Number(match[2])
    if (!Number.isSafeInteger(length) || length <= 0) return null
    start = Math.max(0, total - length)
    end = total - 1
  } else {
    start = Number(match[1])
    end = match[2] === '' ? total - 1 : Math.min(Number(match[2]), total - 1)
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= total) return null
  return { status: 206, start, end }
}

function etagFor(stat) {
  return `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`
}

function serveFile(request, file, stat, { cacheControl = 'private, max-age=60', mime } = {}) {
  const total = stat.size
  const etag = etagFor(stat)
  const lastModified = new Date(stat.mtimeMs).toUTCString()
  const rangeHeader = request.headers.get('range')
  if (!rangeHeader && request.headers.get('if-none-match') === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        'Cache-Control': cacheControl,
        'ETag': etag,
        'Last-Modified': lastModified,
      },
    })
  }
  const range = parseRange(rangeHeader, total)
  if (!range) {
    return new Response(null, {
      status: 416,
      headers: {
        'Content-Range': `bytes */${total}`,
        'Cache-Control': 'no-store',
        'ETag': etag,
        'Last-Modified': lastModified,
      },
    })
  }
  const headers = {
    'Content-Type': mime || mimeFor(file),
    'Cache-Control': cacheControl,
    'Accept-Ranges': 'bytes',
    'Content-Length': String(total === 0 ? 0 : range.end - range.start + 1),
    'ETag': etag,
    'Last-Modified': lastModified,
    'X-Content-Type-Options': 'nosniff',
  }
  if (range.status === 206) headers['Content-Range'] = `bytes ${range.start}-${range.end}/${total}`
  const body = total === 0 || request.method === 'HEAD'
    ? null
    : Readable.toWeb(createReadStream(file, { start: range.start, end: range.end }))
  return new Response(body, { status: range.status, headers })
}

function notFound(message = 'Not found') {
  return new Response(message, {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

function decodeSegment(segment) {
  try { return decodeURIComponent(segment) } catch { return null }
}

function clampInteger(value, min, max, fallback) {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
}

/** Validate a persisted configuration object; unknown fields are dropped. */
export function normalizeSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const projectId = typeof raw.projectId === 'string' && /^[0-9a-f]{8,64}$/i.test(raw.projectId) ? raw.projectId : ''
  return {
    enabled: raw.enabled === true,
    projectId,
    fps: clampInteger(raw.fps, 15, 60, 30),
    sceneLive: raw.sceneLive === true,
    panelOpacity: clampInteger(raw.panelOpacity, 0, 100, 32),
    backgroundBlur: clampInteger(raw.backgroundBlur, 0, 32, 12),
  }
}

async function readSavedSettings() {
  try {
    const parsed = JSON.parse(await fsp.readFile(SETTINGS_FILE, 'utf8'))
    return normalizeSettings(parsed?.config ?? parsed)
  } catch {
    return null
  }
}

async function writeSavedSettings(settings) {
  await fsp.mkdir(path.dirname(SETTINGS_FILE), { recursive: true })
  const body = JSON.stringify({ version: 1, config: settings }, null, 2)
  const temporary = `${SETTINGS_FILE}.${process.pid}.tmp`
  await fsp.writeFile(temporary, body, 'utf8')
  try {
    await fsp.rename(temporary, SETTINGS_FILE)
  } catch {
    await fsp.writeFile(SETTINGS_FILE, body, 'utf8')
    await fsp.rm(temporary, { force: true }).catch(() => {})
  }
}

function sceneSettingsPath(id) {
  return path.join(SCENE_SETTINGS_DIR, `${id}.json`)
}

async function readScenePropertyFile(id) {
  try {
    const parsed = JSON.parse(await fsp.readFile(sceneSettingsPath(id), 'utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.values && typeof parsed.values === 'object'
      ? parsed.values
      : {}
  } catch {
    return {}
  }
}

async function writeScenePropertyFile(id, values) {
  await fsp.mkdir(SCENE_SETTINGS_DIR, { recursive: true })
  const body = JSON.stringify({ version: 1, projectId: id, values }, null, 2)
  const target = sceneSettingsPath(id)
  const temporary = `${target}.${process.pid}.tmp`
  await fsp.writeFile(temporary, body, 'utf8')
  try {
    await fsp.rename(temporary, target)
  } catch {
    await fsp.writeFile(target, body, 'utf8')
    await fsp.rm(temporary, { force: true }).catch(() => {})
  }
}

function readRequestBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0
    let settled = false
    const chunks = []
    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > limit) {
        settled = true
        const error = new Error('Request body is too large')
        error.statusCode = 413
        reject(error)
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
  })
}

function sendJson(res, status, value, extraHeaders = {}) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': String(Buffer.byteLength(body)),
    ...extraHeaders,
  })
  res.end(body)
}

export function apply(ctx) {
  let cache = null
  let cacheAt = 0
  let inflight = null

  async function getScan(force = false) {
    if (!force && cache && Date.now() - cacheAt < SCAN_TTL_MS) return cache
    if (!force && inflight) return inflight
    const pending = (async () => {
      try {
        const result = await scanWallpapers()
        cache = result
        cacheAt = Date.now()
        return result
      } catch (error) {
        const failed = {
          engine: { found: false, path: null },
          items: [],
          error: { code: 'SCAN_FAILED', message: String(error?.message || error).slice(0, 400) },
          scannedAt: Date.now(),
          libraries: [],
          projects: [],
        }
        // Keep a previous successful table when a rescan fails transiently.
        if (!cache) { cache = failed; cacheAt = Date.now() }
        return failed
      }
    })()
    inflight = pending
    try { return await pending } finally { if (inflight === pending) inflight = null }
  }

  function projectById(id) {
    return cache?.projects.find((project) => project.id === id) || null
  }

  async function prepareProject(rawId) {
    const id = decodeSegment(rawId)
    if (!id) return null
    let project = projectById(id)
    if (!project) {
      // Asset requests for an already indexed project must not trigger a
      // whole-library scan whenever SCAN_TTL_MS expires. This matters most
      // for scenes: their wrapper fetches project.json and scene.pkg in
      // sequence, so a stale scan here used to add a full scan to the
      // critical path of the first frame.
      await getScan(false)
      project = projectById(id)
    }
    return { id, project }
  }

  async function readProjectJson(prepared) {
    try {
      const file = await resolveInside(prepared.project.dir, 'project.json')
      if (!file) return null
      return JSON.parse(await fsp.readFile(file, 'utf8'))
    } catch {
      return null
    }
  }

  async function sceneControlsPayload(id, prepared, storedRaw) {
    const projectJson = await readProjectJson(prepared)
    const properties = extractSceneProperties(projectJson)
    const stored = normalizePropertyValues(properties, storedRaw)
    return {
      projectId: id,
      properties,
      stored,
      changed: changedPropertyValues(properties, stored),
    }
  }

  const register = (route) => ctx.effect(() => ctx.webServer.register({ auth: 'required', ...route }))

  register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/api/settings`,
    handler: async (req, res) => {
      const method = String(req.method || 'GET').toUpperCase()
      try {
        if (method === 'GET' || method === 'HEAD') {
          sendJson(res, 200, { config: await readSavedSettings() })
          return
        }
        if (method !== 'POST') {
          sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'GET, HEAD, POST' })
          return
        }
        const text = await readRequestBody(req, SETTINGS_BODY_LIMIT)
        let parsed
        try { parsed = JSON.parse(text) } catch {
          sendJson(res, 400, { ok: false, error: 'Invalid JSON body' })
          return
        }
        const config = normalizeSettings(parsed?.config ?? parsed)
        if (!config) {
          sendJson(res, 400, { ok: false, error: 'Invalid settings object' })
          return
        }
        await writeSavedSettings(config)
        sendJson(res, 200, { ok: true, config })
      } catch (error) {
        sendJson(res, Number(error?.statusCode) || 500, {
          ok: false,
          error: String(error?.message || error).slice(0, 240),
        })
      }
    },
  })

  register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/api/scan`,
    resource: async (request) => {
      const url = new URL(request.url)
      const force = url.searchParams.get('force') === '1' || url.searchParams.get('force') === 'true'
      const result = await getScan(force)
      return jsonResponse({
        ...publicScan(result),
        limits: {
          liveScene: true,
          liveVideo: true,
          liveWeb: false,
          stillFallback: 'preview',
          scanTtlMs: SCAN_TTL_MS,
        },
      })
    },
  })

  register({
    kind: 'prefix',
    path: `${ROUTE_PREFIX}/api/scene-controls`,
    handler: async (req, res) => {
      const method = String(req.method || 'GET').toUpperCase()
      try {
        const url = new URL(req.url, 'http://127.0.0.1')
        const rawId = decodeSegment(url.pathname.slice(`${ROUTE_PREFIX}/api/scene-controls/`.length).replace(/\/+$/, ''))
        const id = cleanProjectId(rawId)
        if (!id) {
          sendJson(res, 400, { ok: false, error: 'Invalid wallpaper id' })
          return
        }
        const prepared = await prepareProject(id)
        if (!prepared?.project || prepared.project.kind !== 'scene') {
          sendJson(res, 404, { ok: false, error: 'Scene not found' })
          return
        }
        if (method === 'GET' || method === 'HEAD') {
          const payload = await sceneControlsPayload(id, prepared, await readScenePropertyFile(id))
          sendJson(res, 200, { ok: true, ...payload })
          return
        }
        if (method !== 'POST') {
          sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'GET, HEAD, POST' })
          return
        }
        const text = await readRequestBody(req, SCENE_SETTINGS_BODY_LIMIT)
        let parsed
        try { parsed = JSON.parse(text) } catch {
          sendJson(res, 400, { ok: false, error: 'Invalid JSON body' })
          return
        }
        const valuesInput = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed.values && typeof parsed.values === 'object' && !Array.isArray(parsed.values) ? parsed.values : parsed)
          : null
        if (!valuesInput) {
          sendJson(res, 400, { ok: false, error: 'Invalid scene values' })
          return
        }
        const projectJson = await readProjectJson(prepared)
        const definitions = extractSceneProperties(projectJson)
        const values = normalizePropertyValues(definitions, valuesInput)
        await writeScenePropertyFile(id, values)
        sendJson(res, 200, {
          ok: true,
          projectId: id,
          properties: definitions,
          stored: values,
          changed: changedPropertyValues(definitions, values),
        })
      } catch (error) {
        sendJson(res, Number(error?.statusCode) || 500, {
          ok: false,
          error: String(error?.message || error).slice(0, 240),
        })
      }
    },
  })

  register({
    kind: 'prefix',
    path: `${ROUTE_PREFIX}/thumb`,
    resource: async (request) => {
      const url = new URL(request.url)
      const rawId = url.pathname.slice(`${ROUTE_PREFIX}/thumb/`.length).replace(/\/+$/, '')
      const prepared = await prepareProject(rawId)
      if (!prepared?.project?.preview) return notFound('Preview not found')
      const file = await resolveInside(prepared.project.dir, prepared.project.preview)
      if (!file) return notFound('Preview not found')
      try {
        const stat = await fsp.stat(file)
        if (!stat.isFile()) return notFound('Preview not found')
        return serveFile(request, file, stat, { cacheControl: 'private, max-age=600' })
      } catch { return notFound('Preview not found') }
    },
  })

  register({
    kind: 'prefix',
    path: `${ROUTE_PREFIX}/media`,
    resource: async (request) => {
      const url = new URL(request.url)
      const rawId = url.pathname.slice(`${ROUTE_PREFIX}/media/`.length).replace(/\/+$/, '')
      const prepared = await prepareProject(rawId)
      if (!prepared?.project || prepared.project.kind !== 'video' || !prepared.project.file) return notFound('Media not found')
      const file = await resolveInside(prepared.project.dir, prepared.project.file)
      if (!file) return notFound('Media not found')
      try {
        const stat = await fsp.stat(file)
        if (!stat.isFile()) return notFound('Media not found')
        return serveFile(request, file, stat, { cacheControl: 'private, max-age=3600' })
      } catch { return notFound('Media not found') }
    },
  })

  register({
    kind: 'prefix',
    path: `${ROUTE_PREFIX}/project`,
    resource: async (request) => {
      const url = new URL(request.url)
      const rest = url.pathname.slice(`${ROUTE_PREFIX}/project/`.length)
      const segments = rest.split('/').map(decodeSegment)
      if (segments.some((segment) => segment === null)) return notFound('Not found')
      const rawId = segments.shift()
      const rel = segments.join('/')
      if (!rawId || !rel) return notFound('Not found')
      const prepared = await prepareProject(rawId)
      if (!prepared?.project) return notFound('Project not found')
      const file = await resolveInside(prepared.project.dir, rel)
      if (!file) return notFound('Project file not found')
      try {
        const stat = await fsp.stat(file)
        if (!stat.isFile()) return notFound('Project file not found')
        // project.json is small and can change when Wallpaper Engine rewrites
        // it. Scene packages and their textures are large and immutable for
        // most sessions: reuse them from the browser cache for ten minutes,
        // while ETag still allows conditional refreshes after expiry.
        const cacheControl = rel === 'project.json'
          ? 'private, max-age=60'
          : 'private, max-age=600'
        return serveFile(request, file, stat, { cacheControl })
      } catch { return notFound('Project file not found') }
    },
  })

  register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/engine/webwallgl.global.min.js`,
    resource: async (request) => {
      try {
        const stat = await fsp.stat(ENGINE_FILE)
        return serveFile(request, ENGINE_FILE, stat, {
          cacheControl: 'private, max-age=86400',
          mime: 'text/javascript; charset=utf-8',
        })
      } catch { return notFound('Scene engine unavailable') }
    },
  })

  register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/scene.html`,
    resource: async () => {
      try {
        const html = await fsp.readFile(SCENE_HTML)
        return new Response(html, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      } catch { return notFound('Scene page unavailable') }
    },
  })
}
