import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'

const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-wallpaper-test-'))
const home = path.join(sandbox, 'home')
const library = path.join(sandbox, 'steam')
const engine = path.join(library, 'steamapps', 'common', 'wallpaper_engine')
const videoDir = path.join(library, 'steamapps', 'workshop', 'content', '431960', 'demo-video')
const sceneDir = path.join(engine, 'projects', 'myprojects', 'demo-scene')
const imageDir = path.join(engine, 'projects', 'myprojects', 'demo-image')
const webDir = path.join(engine, 'projects', 'myprojects', 'demo-web')
process.env.DSH_HOME = home
process.env.DSH_WALLPAPER_STEAM_ROOTS = library

const write = async (file, body) => { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, body) }

let server = null
try {
  await fs.mkdir(path.join(engine, 'projects', 'myprojects'), { recursive: true })
  await write(path.join(engine, 'wallpaper64.exe'), 'fixture')
  await write(path.join(videoDir, 'project.json'), JSON.stringify({ title: 'Video fixture', type: 'video', file: 'clip.webm', preview: 'preview.jpg' }))
  await write(path.join(videoDir, 'clip.webm'), '0123456789abcdef')
  await write(path.join(videoDir, 'preview.jpg'), 'preview-image-bytes')
  await write(path.join(sceneDir, 'project.json'), JSON.stringify({ title: 'Scene fixture', type: 'scene', file: 'scene.pkg', preview: 'preview.png' }))
  await write(path.join(sceneDir, 'scene.pkg'), 'scene-pkg-bytes')
  await write(path.join(sceneDir, 'preview.png'), 'scene-preview-bytes')
  await write(path.join(imageDir, 'project.json'), JSON.stringify({ title: 'Image fixture', type: 'image', preview: 'preview.png' }))
  await write(path.join(imageDir, 'preview.png'), 'image-preview-bytes')
  await write(path.join(webDir, 'project.json'), JSON.stringify({ title: 'Web fixture', type: 'web', file: 'index.html', preview: 'preview.png' }))
  await write(path.join(webDir, 'index.html'), '<script>not served</script>')
  await write(path.join(webDir, 'preview.png'), 'web-preview-bytes')

  const { apply } = await import('../index.js')
  const routes = []
  server = []
  const ctx = {
    effect(fn) { const dispose = fn(); if (typeof dispose === 'function') server.push(dispose); return dispose },
    webServer: { register(route) { routes.push(route); return () => {} } },
  }
  apply(ctx)
  assert.equal(routes.length > 0, true)
  assert.equal(routes.every((route) => route.auth === 'required'), true)
  assert.equal(routes.some((route) => route.path.endsWith('/')), false)

  function find(pathname) {
    const exact = routes.find((route) => route.kind === 'exact' && route.path === pathname)
    if (exact) return exact
    return routes.filter((route) => route.kind === 'prefix' && (pathname === route.path || pathname.startsWith(`${route.path}/`))).sort((a, b) => b.path.length - a.path.length)[0]
  }

  async function resource(url, headers = {}) {
    const pathname = new URL('http://127.0.0.1:24914' + url).pathname
    const route = find(pathname)
    if (!route) return { status: 404, headers: new Headers(), text: '', arrayBuffer: async () => new ArrayBuffer(0) }
    if (typeof route.resource === 'function') return route.resource(new Request('http://127.0.0.1:24914' + url, { headers }), {})
    assert.equal(url, '/dsh-wallpaper/api/settings', 'expected route ' + url)
    const req = Readable.from([])
    req.method = 'GET'
    req.headers = headers
    let status = 0
    let responseHeaders = {}
    let text = ''
    const res = { writeHead(code, values) { status = code; responseHeaders = values; return this }, end(body = '') { text += String(body) } }
    await route.handler(req, res)
    return { status, headers: new Headers(responseHeaders), text, json: async () => JSON.parse(text), arrayBuffer: async () => Buffer.from(text) }
  }

  async function postSettings(body) {
    const route = find('/dsh-wallpaper/api/settings')
    const req = Readable.from([Buffer.from(body)])
    req.method = 'POST'
    req.headers = { 'content-type': 'application/json' }
    let status = 0
    let text = ''
    const res = { writeHead(code) { status = code; return this }, end(body = '') { text += String(body) } }
    await route.handler(req, res)
    return { status, text }
  }

  const scanResponse = await resource('/dsh-wallpaper/api/scan?force=1')
  assert.equal(scanResponse.status, 200)
  const scan = await scanResponse.json()
  assert.equal(scan.engine.found, true)
  assert.equal('projects' in scan, false)
  assert.equal('libraries' in scan, false)
  const video = scan.items.find((it) => it.title === 'Video fixture')
  const scene = scan.items.find((it) => it.title === 'Scene fixture')
  const image = scan.items.find((it) => it.title === 'Image fixture')
  const web = scan.items.find((it) => it.title === 'Web fixture')
  assert.equal(video.kind, 'video')
  assert.equal(scene.kind, 'scene')
  assert.equal(image.kind, 'image')
  assert.equal(web.kind, 'image')

  const thumb = await resource(`/dsh-wallpaper/thumb/${video.id}`)
  assert.equal(thumb.status, 200)
  assert.match(thumb.headers.get('content-type'), /^image\//)
  assert.equal(await thumb.text(), 'preview-image-bytes')

  const media = await resource(`/dsh-wallpaper/media/${video.id}`, { range: 'bytes=2-5' })
  assert.equal(media.status, 206)
  assert.equal(await media.text(), '2345')
  assert.equal(media.headers.get('content-range'), 'bytes 2-5/16')
  const suffix = await resource(`/dsh-wallpaper/media/${video.id}`, { range: 'bytes=-4' })
  assert.equal(suffix.status, 206)
  assert.equal(await suffix.text(), 'cdef')
  const invalid = await resource(`/dsh-wallpaper/media/${video.id}`, { range: 'bytes=99-' })
  assert.equal(invalid.status, 416)
  assert.equal(invalid.headers.get('content-range'), 'bytes */16')
  const headMedia = await resource(`/dsh-wallpaper/media/${video.id}`, { range: 'bytes=0-0' })
  assert.equal(headMedia.status, 206)

  const pkg = await resource(`/dsh-wallpaper/project/${scene.id}/scene.pkg`)
  assert.equal(pkg.status, 200)
  assert.equal(await pkg.text(), 'scene-pkg-bytes')
  assert.equal(pkg.headers.get('cache-control'), 'private, max-age=600')
  const pkgEtag = pkg.headers.get('etag')
  assert.ok(pkgEtag, 'scene package must carry an ETag')
  const cachedPkg = await resource(`/dsh-wallpaper/project/${scene.id}/scene.pkg`, { 'if-none-match': pkgEtag })
  assert.equal(cachedPkg.status, 304)
  assert.equal((await cachedPkg.arrayBuffer()).byteLength, 0)
  const projectJson = await resource(`/dsh-wallpaper/project/${scene.id}/project.json`)
  assert.equal(projectJson.status, 200)
  assert.equal(projectJson.headers.get('cache-control'), 'private, max-age=60')
  const webPreview = await resource(`/dsh-wallpaper/thumb/${web.id}`)
  assert.equal(webPreview.status, 200)
  assert.equal(await webPreview.text(), 'web-preview-bytes')
  const imageThumb = await resource(`/dsh-wallpaper/thumb/${image.id}`)
  assert.equal(imageThumb.status, 200)
  assert.equal(await imageThumb.text(), 'image-preview-bytes')
  const sceneTraversal = await resource(`/dsh-wallpaper/project/${scene.id}/..%2F..%2Fproject.json`)
  assert.equal(sceneTraversal.status, 404)
  const encodedTraversal = await resource(`/dsh-wallpaper/project/${scene.id}/%2e%2e/%2e%2e/project.json`)
  assert.equal(encodedTraversal.status, 404)
  const unknown = await resource('/dsh-wallpaper/project/deadbeef/project.json')
  assert.equal(unknown.status, 404)

  const scenePage = await resource('/dsh-wallpaper/scene.html')
  assert.equal(scenePage.status, 200)
  assert.match(scenePage.headers.get('content-type'), /text\/html/)
  const engineJs = await resource('/dsh-wallpaper/engine/webwallgl.global.min.js', { range: 'bytes=0-99' })
  assert.equal(engineJs.status, 206)
  assert.match(engineJs.headers.get('content-type'), /javascript/)
  assert.equal((await engineJs.arrayBuffer()).byteLength, 100)

  const emptySettings = await resource('/dsh-wallpaper/api/settings')
  assert.equal(emptySettings.status, 200)
  assert.equal((await emptySettings.json()).config, null)
  const saved = await postSettings(JSON.stringify({ enabled: true, projectId: video.id, fps: 999, sceneLive: true, panelOpacity: 500, backgroundBlur: -10, unknownField: 'dropped' }))
  assert.equal(saved.status, 200)
  const savedConfig = JSON.parse(saved.text).config
  assert.deepEqual(savedConfig, { enabled: true, projectId: video.id, fps: 60, sceneLive: true, panelOpacity: 100, backgroundBlur: 0 })
  const loaded = await resource('/dsh-wallpaper/api/settings')
  assert.equal(loaded.status, 200)
  assert.deepEqual((await loaded.json()).config, savedConfig)
  const badSettings = await postSettings('{bad json')
  assert.equal(badSettings.status, 400)
  const cleanConfig = await postSettings(JSON.stringify({ panelOpacity: -7, backgroundBlur: 999 }))
  assert.equal(cleanConfig.status, 200)
  assert.deepEqual(JSON.parse(cleanConfig.text).config, { enabled: false, projectId: '', fps: 30, sceneLive: false, panelOpacity: 0, backgroundBlur: 32 })
  assert.equal((await resource('/dsh-wallpaper/does-not-exist')).status, 404)
  console.log('host route tests passed')
} finally {
  if (server) for (const dispose of server.reverse()) { try { await dispose() } catch {} }
  await fs.rm(sandbox, { recursive: true, force: true })
}
