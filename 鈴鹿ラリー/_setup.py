# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""ゲームの開発環境を準備する。インストール先はプロジェクト内に限定する。"""
import argparse
import json
import os
import re
from pathlib import Path
import shutil
import stat
import subprocess
import sys

sys.dont_write_bytecode = True
import _electron
from _reuse import fingerprint, matches, save

ROOT = Path(__file__).resolve().parent
MODULES = ROOT / 'node_modules'
ELECTRON = MODULES / 'electron' / 'dist' / 'electron.exe'
MIN_NODE = (22, 12, 0)


def _write(message, color, stream=None):
    stream = sys.stdout if stream is None else stream
    if stream.isatty() and 'NO_COLOR' not in os.environ:
        message = f'\033[{color}m{message}\033[0m'
    print(message, file=stream, flush=True)


def info(message):
    _write(f'[INFO] {message}', 92)


def ok(message):
    _write(f'[OK] {message}', 94)


def warn(message):
    _write(f'[WARN] {message}', 93)


def error(message):
    _write(f'[NG] {message}', 91, sys.stderr)


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def project():
    package = read_json(ROOT / 'package.json')
    name = package.get('name', '')
    title = package.get('productName', '')
    required = ('electron/main.cjs', 'electron/preload.cjs', 'electron/identity.cjs',
                'index.html', 'src/app.js', 'src/controller.js', 'tools/package.mjs')
    if (not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', name)
            or not title or re.search(r'[<>:"/\\|?*\x00-\x1f]', title) or title.endswith((' ', '.'))
            or package.get('main') != 'electron/main.cjs'
            or not package.get('game', {}).get('appId')
            or not all((ROOT / f).is_file() for f in required)):
        raise ValueError(f'ゲームのプロジェクトを確認できません。{ROOT}')
    return package


def local_directory(name, *, parent=ROOT):
    """既存のリンク、ジャンクション、プロジェクト外への書き込みを拒否する。"""
    if parent != ROOT and local_directory(parent.name) != parent:
        raise ValueError(f'プロジェクト内のフォルダーを指定してください。{parent}')
    path = parent / name
    if path.parent != parent or path.name != name or name in ('', '.', '..'):
        raise ValueError(f'フォルダー名を確認してください。{name}')
    try:
        info = path.lstat()
    except FileNotFoundError:
        return path
    if (not stat.S_ISDIR(info.st_mode) or path.is_symlink()
            or getattr(info, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
            or path.resolve(strict=True) != path):
        raise ValueError(f'通常のフォルダー以外は変更できません。{path}')
    return path


def local_file(parent, name):
    """配布ファイルやログのリンクをたどらない。"""
    if parent != ROOT and local_directory(parent.name) != parent:
        raise ValueError(f'プロジェクト内のフォルダーを指定してください。{parent}')
    path = parent / name
    if path.name != name or path.parent != parent:
        raise ValueError(f'ファイル名を確認してください。{name}')
    try:
        info = path.lstat()
    except FileNotFoundError:
        return path
    if (not stat.S_ISREG(info.st_mode) or path.is_symlink()
            or getattr(info, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
            or path.resolve(strict=True) != path):
        raise ValueError(f'通常ファイル以外は変更できません。{path}')
    return path


def environment():
    env = os.environ.copy()
    for key in ('ELECTRON_RUN_AS_NODE', 'ELECTRON_OVERRIDE_DIST_PATH',
                'ELECTRON_INSTALL_ARCH', 'ELECTRON_INSTALL_PLATFORM'):
        env.pop(key, None)
    return env


def node_runtime():
    node = shutil.which('node.exe')
    if sys.platform != 'win32' or not node:
        raise RuntimeError('Windows x64 版 Node.js 22.12 以降と npm が必要です。https://nodejs.org/')
    stamp = subprocess.check_output(
        [node, '-p', 'process.versions.node+" "+process.arch'], cwd=ROOT, text=True,
    ).strip()
    version, arch = stamp.split()
    if tuple(map(int, version.split('.'))) < MIN_NODE or arch != 'x64':
        raise RuntimeError(f'Node.js 22.12 以降の x64 版が必要です。現在は {stamp}')
    info(f'Node.js: {stamp}')
    return node


def ready(expected):
    """npm パッケージと、別に展開される Electron 本体の両方を確認する。"""
    try:
        for name, version in expected.items():
            if read_json(MODULES / name / 'package.json')['version'] != version:
                return False
        electron = ELECTRON.parent
        if (electron / 'version').read_text().strip().lstrip('v') != expected['electron']:
            return False
        if (electron.parent / 'path.txt').read_text().strip() != ELECTRON.name:
            return False
        files = [
            'electron/dist/electron.exe', 'electron/dist/resources/default_app.asar',
            'electron/dist/icudtl.dat', 'electron/dist/resources.pak',
            'electron/dist/locales/ja.pak', 'electron/dist/locales/en-US.pak',
            'three/LICENSE', 'three/build/three.core.min.js', 'three/build/three.module.min.js',
        ]
        if 'pngjs' in expected:
            files.append('pngjs/lib/png.js')
        if 'resedit' in expected:
            files.extend(('resedit/dist/index.js', 'pe-library/dist/index.js'))
        return all((MODULES / path).is_file() and (MODULES / path).stat().st_size for path in files)
    except (OSError, ValueError, KeyError, TypeError):
        return False


def setup_inputs(version):
    sources = ('package.json', 'package-lock.json', '_setup.py', '_reuse.py', '_electron.py')
    inputs = {'sources': fingerprint(ROOT, sources), 'platform': sys.platform, 'electron': version}
    for command in ('node.exe', 'npm.cmd'):
        path = shutil.which(command)
        if path:
            data = Path(path).stat()
            inputs[command] = [path, data.st_size, data.st_mtime_ns]
    return inputs


def installed():
    return fingerprint(MODULES, ('.',), inventory=True)


def setup(*, force=False, check=False, version=None):
    package = project()
    local_directory('node_modules')
    record = local_file(MODULES, '.aidiy-setup.json')
    if version is None:
        version = _electron.selected_version(ROOT, online=not check and not ELECTRON.is_file())
    expected = dict(package['devDependencies'], electron=version)
    inputs = setup_inputs(version)
    current = not force and ready(expected) and matches(record, inputs, installed)
    if current and not check and 'node.exe' in inputs:
        warn(f'セットアップ済みです。依存関係に変更がないため、セットアップをスキップします（Electron {version}）。')
        return inputs['node.exe'][0]
    node = node_runtime()
    lock = read_json(ROOT / 'package-lock.json')['packages']
    if lock[''].get('name') != package['name'] or lock[''].get('version') != package['version']:
        raise ValueError('プロジェクト名またはバージョンが package-lock.json と一致しません。')
    if lock[''].get('devDependencies') != package['devDependencies']:
        raise ValueError('開発用パッケージの指定が package-lock.json と一致しません。')
    for name, required in package['devDependencies'].items():
        locked = lock.get('node_modules/' + name, {}).get('version')
        if name == 'electron' and isinstance(required, str) and required.startswith('>='):
            minimum = _electron.version_key(required[2:])
            actual = _electron.version_key(locked)
            if minimum and actual and actual >= minimum:
                continue
        if locked != required:
            raise ValueError(f'{name} の package.json と package-lock.json が一致しません。')
    if not current:
        if check:
            if record.exists() or not ready(expected):
                raise RuntimeError('開発環境が未準備か変更されています。python _setup.py を実行してください。')
        else:
            install(node, expected, inputs, record, lock['node_modules/electron']['version'])
    deps = ' / '.join(f'{key} {value}' for key, value in expected.items())
    info(f'開発用パッケージ: {deps}')
    ok(f"{package['productName']} {package['version']} の開発環境を確認しました。")
    return node


def install(node, expected, inputs, record, baseline):
    npm = shutil.which('npm.cmd')
    if not npm:
        raise RuntimeError('npm が見つかりません。Node.js と npm のインストールを確認してください。')
    record.unlink(missing_ok=True)
    info('package-lock.json に従って開発用パッケージを導入します。')
    subprocess.run([npm, 'ci', '--include=dev', '--ignore-scripts', '--prefer-offline',
                    '--no-fund', '--no-audit'], cwd=ROOT, env=environment(), check=True)
    version = expected['electron']
    if version != baseline:
        info(f'Electron npm パッケージを {version} に更新します。')
        subprocess.run([npm, 'install', '--no-save', '--ignore-scripts', '--include=dev',
                        '--prefer-offline', '--no-fund', '--no-audit', f'electron@{version}'],
                       cwd=ROOT, env=environment(), check=True)
    _electron.prepare(ROOT, node, version, environment(), info, warn)
    if not ready(expected):
        raise RuntimeError('Electron または開発用パッケージの導入に失敗しました。')
    if setup_inputs(version) != inputs:
        raise RuntimeError('セットアップ中に入力が変わりました。再実行してください。')
    local_directory('node_modules')
    save(local_file(MODULES, record.name), inputs, installed())


def run_cli(action):
    try:
        # パイプに出力するときも、UTF-8 の端末で日本語が文字化けしないようにする。
        if sys.platform == 'win32' and not os.environ.get('PYTHONIOENCODING'):
            import ctypes
            utf8 = ctypes.windll.kernel32.GetConsoleOutputCP() in (0, 65001)
            for stream in (sys.stdout, sys.stderr):
                if hasattr(stream, 'reconfigure') and not stream.isatty():
                    stream.reconfigure(encoding='utf-8' if utf8 else stream.encoding, errors='replace')
        return action() or 0
    except KeyboardInterrupt:
        error('中断しました。')
        return 130
    except (OSError, ValueError, KeyError, RuntimeError, subprocess.SubprocessError) as exc:
        error(f'{ROOT.name}: {exc}')
        return 1


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--check', action='store_true', help='環境を確認するだけで変更しない')
    group.add_argument('--force', action='store_true', help='依存パッケージを再導入する')
    options = parser.parse_args()
    version = _electron.selected_version(ROOT, online=not options.check, refresh=options.force)
    setup(force=options.force, check=options.check, version=version)
    info('デバッグ実行には python _start.py、配布版の作成には python _build.py を使用してください。')


if __name__ == '__main__':
    raise SystemExit(run_cli(main))
