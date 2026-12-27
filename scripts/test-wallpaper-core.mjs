import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizeProjectRelative, publicScan, resolveInside } from '../core.js'

const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-wallpaper-core-'))
try {
  const project = path.join(sandbox, 'project')
  const outside = path.join(sandbox, 'outside.txt')
  await fs.mkdir(path.join(project, 'scenes'), { recursive: true })
  await fs.writeFile(outside, 'outside')
  await fs.writeFile(path.join(project, 'scenes', 'scene.pkg'), 'fixture')
  assert.equal(normalizeProjectRelative('scene/scene.pkg'), 'scene/scene.pkg')
  assert.equal(normalizeProjectRelative('.\\scene\\scene.pkg'), 'scene/scene.pkg')
  assert.equal(normalizeProjectRelative('./scene.pkg'), 'scene.pkg')
  assert.equal(normalizeProjectRelative('scene.pkg?x=1#fragment'), 'scene.pkg')
  assert.equal(normalizeProjectRelative('../secret'), null)
  assert.equal(normalizeProjectRelative('/etc/passwd'), null)
  assert.equal(normalizeProjectRelative('C:\\secret'), null)
  assert.equal(normalizeProjectRelative('a/../b'), 'b')
  assert.equal(normalizeProjectRelative('a\u0000b'), null)
  assert.equal(normalizeProjectRelative(''), null)
  assert.equal(normalizeProjectRelative('.'), null)
  assert.equal(normalizeProjectRelative(42), null)
  assert.equal(await resolveInside(project, '../outside.txt'), null)
  assert.equal(await resolveInside(project, '/etc/passwd'), null)
  assert.ok((await resolveInside(project, 'scenes/scene.pkg')).endsWith('scene.pkg'))

  const scan = { engine: { found: true }, items: [{ id: 'abc', title: 'Test' }], error: null, libraries: [sandbox], projects: [{ id: 'abc', dir: project }] }
  const publicView = publicScan(scan)
  assert.deepEqual(publicView.items, scan.items)
  assert.equal('libraries' in publicView, false)
  assert.equal('projects' in publicView, false)
  assert.equal(scan.projects[0].dir, project)
  const helperPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'scene.html')
  assert.equal((await fs.stat(helperPath)).isFile(), true)
  console.log('core tests passed')
} finally {
  await fs.rm(sandbox, { recursive: true, force: true })
}
