import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'))
assert.equal(manifest.name, '@local/dsh-wallpaper-engine')
assert.equal(manifest.version, '0.7.1')
assert.equal(manifest.engines.dsh, '>=0.2.2-rc.3 <0.2.3-0 || >=0.4.0-alpha.2 <0.5.0')
assert.equal(manifest.license, 'MIT')
assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(manifest.exports['.'], './index.js')
for (const file of manifest.files) {
  const stat = await fs.stat(path.join(root, file)).catch(() => null)
  assert.ok(stat, `missing published file: ${file}`)
}
for (const file of ['locale/zh.json', 'locale/en.json', 'cordis.patch.yml']) {
  const stat = await fs.stat(path.join(root, file)).catch(() => null)
  assert.ok(stat, `missing plugin metadata: ${file}`)
}
for (const file of ['locale/zh.json', 'locale/en.json']) {
  JSON.parse(await fs.readFile(path.join(root, file), 'utf8'))
}
const patch = await fs.readFile(path.join(root, 'cordis.patch.yml'), 'utf8')
assert.match(patch, /include:dsh-wallpaper-engine|id:\s*dsh-wallpaper-engine/)
const engine = await fs.stat(path.join(root, 'assets', 'engine', 'webwallgl.global.min.js'))
assert.ok(engine.size > 100000)
const sceneHtml = await fs.readFile(path.join(root, 'assets', 'scene.html'), 'utf8')
assert.match(sceneHtml, /\.createScene\s*\(/, 'scene wrapper must use webwallgl createScene')
assert.match(sceneHtml, /renderDpr/, 'scene wrapper must pass an explicit renderDpr')
assert.doesNotMatch(sceneHtml, /instance\.setProperties/, 'scene wrapper must not use the unsafe v3.0.2 live setProperties path')
assert.match(sceneHtml, /instance\.destroy\(\)/, 'scene wrapper must destroy the old instance before rebuilding')
assert.doesNotMatch(sceneHtml, /WebWallGL\.mount\s*\(/, 'scene wrapper must not use the full mount path')
assert.doesNotMatch(sceneHtml, /blockedEvents|audioBlocked|__dshwpPlaybackShield|webSandbox/, 'scene wrapper must not carry the obsolete shield')
assert.doesNotMatch(sceneHtml, /AudioContext\s*=/, 'scene wrapper must not stub AudioContext')
const client = await fs.readFile(path.join(root, 'client.js'), 'utf8')
assert.doesNotMatch(client, /data\.state === 'ready' \|\| data\.state === 'pong'/, 'pong must not satisfy the scene ready state')
assert.match(client, /SCENE_LOAD_TIMEOUT_MS/, 'scene load timeout must be explicit')
assert.match(client, /sceneFallback/, 'scene failures should fall back to the preview when available')
assert.match(client, /SceneControls/, 'wallpaper scene console component must be bundled')
assert.match(client, /scene-controls/, 'scene console protocol must be present')
const readme = await fs.readFile(path.join(root, 'README.md'), 'utf8')
assert.match(readme, /0\.7\.0|自定义控制台|Wallpaper console/, 'README should document scene controls')
for (const version of ['0.2.2-rc.3', '0.4.0-alpha.2']) {
  assert.ok(readme.includes(version), `README does not mention validated DSH ${version}`)
}
console.log('release manifest tests passed')
