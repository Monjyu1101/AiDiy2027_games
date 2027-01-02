"""Windows x64 の Electron を各作品へ展開する。共有するのは取得した ZIP と版情報のみ。"""
import http.client
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
import urllib.request
from zipfile import ZipFile

from _reuse import digest

CACHE = Path.home() / '.aidiy' / 'cache' / 'electron'


def version_key(version):
    """プレリリースを除いた数値の版を、メジャーをまたいで比較する。"""
    if not isinstance(version, str) or not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version):
        return None
    return tuple(map(int, version.split('.')))


def latest_stable(cache, *, refresh=False):
    """npm の latest を短時間だけ共有する。照会失敗時には導入済みの版を使える。"""
    record = cache / "npm-latest.txt"
    try:
        age = time.time() - record.stat().st_mtime
        if not refresh and 0 <= age < 300 and record.resolve() == record:
            version = record.read_text(encoding="ascii").strip()
            if version_key(version):
                return version
    except (OSError, ValueError):
        pass
    try:
        with urllib.request.urlopen("https://registry.npmjs.org/electron/latest", timeout=4) as response:
            version = json.load(response)["version"]
        if not version_key(version):
            return None
    except (OSError, ValueError, KeyError, TypeError, http.client.HTTPException):
        return None
    try:
        if cache.resolve() == cache and record.resolve() == record:
            cache.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile("w", dir=cache, encoding="ascii", delete=False) as stream:
                stream.write(version + "\n")
            temporary = Path(stream.name)
            try:
                temporary.replace(record)
            finally:
                temporary.unlink(missing_ok=True)
    except OSError:
        pass
    return version


def selected_version(root, *, online=True, refresh=False):
    lock = json.loads((root / 'package-lock.json').read_text(encoding='utf-8-sig'))
    baseline = lock['packages']['node_modules/electron']['version']
    if not version_key(baseline):
        raise ValueError('Electron のロックファイルの版が不正です。')
    choices = [baseline]
    try:
        installed = root / 'node_modules/electron/package.json'
        current = json.loads(installed.read_text(encoding='utf-8'))['version']
        if version_key(current):
            choices.append(current)
    except (OSError, ValueError, KeyError, TypeError):
        pass
    if online:
        latest = latest_stable(CACHE, refresh=refresh)
        if latest:
            choices.append(latest)
    return max(choices, key=version_key)


def cache_archive(archive, checksum):
    """公式インストーラーが保存した ZIP を照合後に共有する。古い版は残す。"""
    default = Path(os.environ.get('LOCALAPPDATA', Path.home() / 'AppData/Local')) / 'electron/Cache'
    native = Path(os.environ.get('electron_config_cache') or default)
    for source in native.glob('*/' + archive.name):
        if not source.is_file() or source.resolve() != source:
            continue
        archive.parent.mkdir(parents=True, exist_ok=True)
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(dir=archive.parent, delete=False) as stream:
                temporary = Path(stream.name)
                with source.open('rb') as original:
                    shutil.copyfileobj(original, stream)
            if digest(temporary) == checksum:
                temporary.replace(archive)
                return True
        finally:
            if temporary:
                temporary.unlink(missing_ok=True)
    return False


def prepare(root, node, version, env, info, warn):
    package = root / 'node_modules/electron'
    if json.loads((package / 'package.json').read_text(encoding='utf-8'))['version'] != version:
        raise RuntimeError('Electron npm パッケージの版が一致しません。')
    archive = CACHE / f'electron-v{version}-win32-x64.zip'
    checksums = json.loads((package / 'checksums.json').read_text(encoding='utf-8'))
    expected = checksums[archive.name]
    if archive.resolve() == archive and archive.is_file():
        if digest(archive) == expected:
            info(f'Electron の共有キャッシュを再利用します: {archive.name}')
            dist = package / 'dist'
            if dist.resolve() != dist:
                raise ValueError('Electron の展開先がリンクです。')
            with ZipFile(archive) as bundle:
                bundle.extractall(dist)
            types = dist / 'electron.d.ts'
            if types.is_file():
                types.replace(package / types.name)
            (package / 'path.txt').write_text('electron.exe', encoding='ascii')
            return
        warn('Electron の共有 ZIP が照合値と一致しないため、再取得します。')
    info(f'Electron {version} を公式インストーラーで準備します。')
    subprocess.run([node, 'node_modules/electron/install.js'], cwd=root, env=env, check=True)
    try:
        if archive.resolve() == archive and cache_archive(archive, expected):
            info(f'Electron の共有キャッシュに保存しました: {archive.name}')
            return
    except OSError as exc:
        warn(f'Electron の共有 ZIP の保存に失敗しました: {exc}')
        return
    warn('共有 ZIP を保存できなかったため、インストーラーのキャッシュを使用します。')
