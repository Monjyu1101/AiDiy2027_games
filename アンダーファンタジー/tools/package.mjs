import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, renameSync, rmSync, writeFileSync
} from 'node:fs'
import {basename, dirname, join, relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {styleText} from 'node:util'
import {archive, digest, verifyArchive} from './build/archive.mjs'
import {brand} from './build/branding.mjs'

const root = realpathSync.native(fileURLToPath(new URL('..', import.meta.url)))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const name = pkg.productName
const zipName = name + '-win-x64.zip'
const flags = process.argv.slice(2)
const stage = flags.find(arg => arg.startsWith('--stage='))?.slice(8)
if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Use Windows x64 to build')
if (!name || /[<>:"/\\|?*\x00-\x1f]|[ .]$/.test(name)) throw Error('Invalid productName')
if (stage !== undefined && !/^compile-[a-z0-9_-]+$/.test(stage)) throw Error('Invalid stage')
if (pkg.game.diagnostics.some(file => !/^[a-z0-9-]+\.c?js$/.test(file))) throw Error('Invalid diagnostic')

// Keep all output directories inside the project.
function directory(parent, leaf) {
  const dir = join(parent, leaf)
  if (!existsSync(dir)) mkdirSync(dir)
  if (!lstatSync(dir).isDirectory() || realpathSync.native(dir) !== dir) throw Error('Invalid folder ' + dir)
  return dir
}

function build(base) {
  const runtime = dirname(createRequire(import.meta.url)('electron'))
  const portable = join(base, name)
  const binary = join(portable, name + '.exe')
  const app = join(portable, 'resources', 'app')
  mkdirSync(app, {recursive: true})
  for (const entry of readdirSync(runtime, {withFileTypes: true})) {
    if (!entry.isFile() || entry.name === 'electron.exe') continue
    cpSync(join(runtime, entry.name), join(portable, entry.name))
  }
  for (const locale of ['ja.pak', 'en-US.pak']) {
    cpSync(join(runtime, 'locales', locale), join(portable, 'locales', locale))
  }
  brand(root, binary, pkg, base, join(runtime, 'electron.exe'))
  const files = [
    'electron', 'index.html', 'src', 'assets',
    'node_modules/three/LICENSE', 'node_modules/three/build/three.core.min.js',
    'node_modules/three/build/three.module.min.js',
    ...pkg.game.diagnostics.map(file => 'tools/check/' + file)
  ]
  // Empty asset folders have a Git marker that is unnecessary at runtime.
  const filter = path => basename(path) !== '.gitkeep'
  for (const file of files) cpSync(join(root, file), join(app, file), {recursive: true, filter})
  const {scripts, devDependencies, ...manifest} = pkg
  writeFileSync(join(app, 'package.json'), JSON.stringify(manifest, null, 2) + '\n')
  const manual = readFileSync(join(root, 'docs', 'manual.txt'), 'utf8').replace(/\r?\n/g, '\r\n')
  if(!stage){
    const doc=join(root,'docs')
    const target=join(portable,'guide')
    const guide=readFileSync(join(doc,'guide.html'),'utf8')
      .replaceAll('../assets/','./resources/app/assets/')
      .replaceAll('./screens/','./guide/screens/')
      .replace('./guide.css','./guide/guide.css')
      .replace('./planner.js','./guide/planner.js')
    writeFileSync(join(portable,'冒険ガイド.html'),guide)
    // README 用の 4K 画像はガイドから参照しない。配布 ZIP に重複して入れない。
    const guideFile = path => filter(path) && basename(path) !== 'preview.png'
    for(const file of ['guide.css','planner.js','screens'])
      cpSync(join(doc,file),join(target,file),{recursive:true,filter:guideFile})
  }
  const help=stage?'':'画像付きの遊び方と買い物メモは、同じフォルダーの「冒険ガイド.html」で開けます。\r\n\r\n'
  writeFileSync(join(portable, 'はじめに.txt'), '\ufeff' + help + manual)
  cpSync(join(root, 'NOTICE.md'), join(portable, 'NOTICE.md'))
}

async function verify(base) {
  const zip = join(base, zipName)
  const expected = await digest(zip) + '  ' + zipName
  if (readFileSync(zip + '.sha256', 'utf8').trim() !== expected) throw Error('ZIP checksum mismatch')
  const folder = flags.includes('--extract')
    ? mkdtempSync(join(directory(check, 'unpacked'), 'release-')) : null
  const count = verifyArchive(zip, join(base, name), folder)
  console.log(styleText('blueBright', `[OK] ZIP の整合性を確認しました（${count} ファイル）。`))
  if (folder) {
    writeFileSync(join(check, 'extracted.txt'), relative(root, join(folder, name, name + '.exe')))
  }
}

// Swap complete builds to keep stale modules out of the release. Other files
// directly in dist (videos, reports, etc.) stay in place.
function publish(base, dist, files) {
  const old = directory(base, 'previous')
  const backedUp = [], installed = []
  for (const file of files) {
    const target = join(dist, file)
    if (!existsSync(target)) continue
    if (file === name) {
      directory(dist, name)
      const manifest = join(target, 'resources', 'app', 'package.json')
      if (JSON.parse(readFileSync(manifest, 'utf8')).name !== pkg.name) throw Error('Unknown build ' + target)
    } else if (!lstatSync(target).isFile()) throw Error('Invalid output ' + target)
  }
  try {
    for (const file of files) {
      const target = join(dist, file)
      if (existsSync(target)) {
        renameSync(target, join(old, file))
        backedUp.push(file)
      }
      renameSync(join(base, file), target)
      installed.push(file)
    }
  } catch (error) {
    for (const file of installed.reverse()) renameSync(join(dist, file), join(base, file))
    for (const file of backedUp) renameSync(join(old, file), join(dist, file))
    throw error
  }
  console.log(styleText('blueBright', '[OK] 配布用フォルダーを作成しました: ' + join(dist, name)))
}

const check = directory(root, '.check')
if (flags.includes('--check-only')) {
  await verify(directory(root, 'dist'))
} else {
  // _build.py owns its own empty stage and never changes dist.
  const base = stage ? directory(check, stage) : mkdtempSync(join(check, 'compile-'))
  if (readdirSync(base).length) throw Error('Build stage must be empty')
  build(base)
  const files = [name]
  if (flags.includes('--zip')) {
    const zip = await archive(join(base, name), join(base, zipName))
    console.log(styleText('blueBright', `[OK] ZIP を作成しました: ${zip.file}（${zip.files} ファイル、${zip.bytes} バイト）`))
    console.log(styleText('greenBright', '[INFO] SHA-256: ' + zip.sha256))
    await verify(base)
    files.push(zipName, zipName + '.sha256')
  }
  if (!stage) {
    publish(base, directory(root, 'dist'), files)
    if (dirname(base) === check && realpathSync.native(base) === base) rmSync(base, {recursive: true})
  }
}
