import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {dirname, join, relative, resolve, sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = file => readFileSync(join(root, file), 'utf8')
const pkg = JSON.parse(read('package.json'))

test('the entire renderer module tree loads before bootstrapping the desktop window', async () => {
  const {Game} = await import('../src/controller.js')
  assert.equal(typeof Game,'function')
})

test('project name, version and dependencies match the lockfile', () => {
  const lock = JSON.parse(read('package-lock.json')).packages['']
  assert.match(pkg.name, /^[a-z0-9]+(-[a-z0-9]+)*$/)
  assert.equal(pkg.name, lock.name)
  assert.equal(pkg.version, lock.version)
  assert.deepEqual(pkg.devDependencies, lock.devDependencies)
  assert.ok(pkg.game.appId)
  for (const key of ['start', 'dev', 'demo', 'test', 'check', 'verify', 'icon', 'build', 'release']) {
    assert.ok(pkg.scripts[key], 'Missing npm script ' + key)
  }
})

test('standard development folders are present after checkout', () => {
  for (const folder of [
    'assets/audio', 'assets/icons', 'assets/images', 'docs/art', 'electron',
    'src/audio', 'src/render', 'src/sim', 'src/styles', 'src/ui', 'test',
    'tools/assets', 'tools/build', 'tools/check', 'tools/sim'
  ]) assert.ok(statSync(join(root, folder)).isDirectory(), folder)
})

test('desktop, renderer and release entry points are present', () => {
  assert.equal(pkg.main, 'electron/main.cjs')
  const page = read('index.html')
  assert.ok(page.includes('<title>' + pkg.productName + '</title>'))
  assert.ok(page.includes('src="./src/app.js"'))
  for (const file of [
    '_setup.py', '_start.py', '_build.py', '_cleanup.py',
    '.editorconfig', '.gitattributes', '.gitignore', 'README.md', 'docs/development.md',
    pkg.main, 'electron/preload.cjs', 'electron/identity.cjs',
    'src/app.js', 'src/controller.js', 'src/input.js', 'src/profile.js', 'src/three.js',
    'src/styles/base.css', 'src/styles/ui.css', 'src/audio/sound.js', 'src/render/assets.js',
    'assets/icons/icon.ico', 'assets/icons/icon.png', 'docs/manual.txt', 'NOTICE.md',
    'tools/package.mjs', 'tools/build/portable.cs', 'tools/build/launch-card.cs', 'tools/assets/icon.mjs', 'tools/check/verify.cjs',
    'docs/guide.html', 'docs/planner.js', 'docs/guide.css', 'tools/assets/guide.mjs', 'tools/check/guide.cjs',
    ...pkg.game.diagnostics.map(file => 'tools/check/' + file)
  ]) assert.ok(statSync(join(root, file)).isFile(), file)
})

test('local module references and filenames follow the project layout', () => {
  for (const folder of ['src', 'electron', 'tools', 'test', 'assets', 'docs']) {
    const dir = join(root, folder)
    for (const entry of readdirSync(dir, {recursive: true, withFileTypes: true})) {
      const file = join(entry.parentPath, entry.name)
      const path = relative(root, file)
      if (entry.isFile() && entry.name === '.gitkeep') continue
      assert.match(entry.name, /^[a-z0-9]+(-[a-z0-9]+)*(\.test)?(\.[a-z0-9]+)?$/, path)
      if (!entry.isFile() || !/\.[cm]?js$/.test(file)) continue
      const imports = /(?:\bfrom\s+|\bimport\s+|\b(?:import|require)\s*\(\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g
      for (const [, link] of read(path).matchAll(imports)) {
        // Dynamic imports inside webContents.executeJavaScript resolve from index.html.
        const base = file.endsWith('.cjs') && link.startsWith('./tools/') ? root : dirname(file)
        const target = resolve(base, link)
        assert.ok(!relative(root, target).startsWith('..' + sep), path + ' -> ' + link)
        assert.ok(statSync(target).isFile(), path + ' -> ' + link)
      }
    }
  }
})
