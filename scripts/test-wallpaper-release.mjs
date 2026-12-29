import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'))
assert.equal(manifest.name, '@local/dsh-wallpaper-engine')
assert.equal(manifest.version, '0.5.0')
assert.equal(manifest.engines.dsh, '>=0.2.2-rc.3 <0.2.3-0 || ^0.4.0-alpha.2')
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
const readme = await fs.readFile(path.join(root, 'README.md'), 'utf8')
for (const version of ['0.2.2-rc.3', '0.4.0-alpha.2']) {
  assert.ok(readme.includes(version), `README does not mention validated DSH ${version}`)
}
console.log('release manifest tests passed')
