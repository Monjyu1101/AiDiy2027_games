"""作品単体での変更判定、版の選択、共有 ZIP を通信や実際のビルドなしで検証する。"""
from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch
from zipfile import ZipFile

import _games


def 読み込む(root, name):
    spec = spec_from_file_location(name, root / (name + '.py'))
    module = module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


class 再利用(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        self.cache = self.root / 'cache'

    def 作品を用意(self, title):
        root = self.root / title
        root.mkdir()
        for name in ('_reuse.py', '_electron.py', '_setup.py', '_build.py', 'package.json', 'package-lock.json'):
            shutil.copyfile(_games.ルート / title / name, root / name)
        for name in ('electron/main.cjs', 'electron/preload.cjs', 'electron/identity.cjs', 'index.html',
                     'src/app.js', 'src/controller.js', 'assets/icon.png', 'tools/package.mjs', 'NOTICE.md',
                     'docs/manual.txt', 'tools/build/portable.cs', 'tools/check/test.cjs'):
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b'abc')
        with patch.dict(sys.modules), patch.object(sys, 'dont_write_bytecode', True):
            self.reuse = 読み込む(root, '_reuse')
            self.electron = 読み込む(root, '_electron')
            self.electron.CACHE = self.cache
            self.setup = 読み込む(root, '_setup')
            self.build = 読み込む(root, '_build')
        return root

    def test_同じ時刻とサイズでも内容の変更を検出(self):
        for title in _games.作品名.values():
            with self.subTest(作品=title):
                root = self.作品を用意(title)
                initial = self.build.build_inputs()
                source = root / 'src/app.js'
                (root / 'README.md').write_text('紹介のみ', encoding='utf-8')
                source.touch()
                self.assertEqual(initial, self.build.build_inputs())
                stamp = source.stat()
                source.write_bytes(b'xyz')
                os.utime(source, ns=(stamp.st_atime_ns, stamp.st_mtime_ns))
                self.assertNotEqual(initial, self.build.build_inputs())

    def test_EXEの再利用と再検証と破損検知(self):
        for title in _games.作品名.values():
            with self.subTest(作品=title):
                root = self.作品を用意(title)
                exe = root / 'bin' / (title + '.exe')
                record = root / '.check/.aidiy-build.json'
                exe.parent.mkdir()
                record.parent.mkdir()
                exe.write_bytes(b'original')
                inputs = {'electron': '45.8.3', 'sources': self.build.build_inputs()}
                self.reuse.save(record, inputs, self.reuse.digest(exe))
                self.build.selected_version = Mock(return_value='45.8.3')
                self.build.warn = Mock()
                self.build.verify_exe = Mock()
                self.build.compiler = Mock(side_effect=RuntimeError('再ビルド'))
                self.build.build(verify=True)
                self.build.compiler.assert_not_called()
                self.build.verify_exe.assert_called_once()
                self.assertNotEqual(exe, self.build.verify_exe.call_args.args[0])
                self.assertEqual(exe.read_bytes(), b'original')
                exe.write_bytes(b'modified')
                with self.assertRaisesRegex(RuntimeError, '再ビルド'):
                    self.build.build()
                self.assertFalse(record.exists())

    def test_依存ファイルの欠損と記録の破損(self):
        root = self.作品を用意('鈴鹿ラリー')
        dep = root / 'node_modules/electron/dist/version'
        dep.parent.mkdir(parents=True)
        dep.write_bytes(b'45.8.3')
        record = root / 'node_modules/.aidiy-setup.json'
        self.reuse.save(record, {}, self.setup.installed())
        self.assertTrue(self.reuse.matches(record, {}, self.setup.installed))
        dep.unlink()
        self.assertFalse(self.reuse.matches(record, {}, self.setup.installed))
        record.write_bytes(b'{')
        self.assertFalse(self.reuse.matches(record, {}, self.setup.installed))

    def test_メジャー更新と一時キャッシュとオフライン(self):
        root = self.作品を用意('鈴鹿ラリー')
        # 配布用のロックファイルが将来更新されても、旧版からの更新を検証する。
        lock = {'packages': {'node_modules/electron': {'version': '49.9.9'}}}
        (root / 'package-lock.json').write_text(json.dumps(lock), encoding='utf-8')
        installed = root / 'node_modules/electron/package.json'
        installed.parent.mkdir(parents=True)
        installed.write_bytes(b'{"version":"49.9.10"}')
        with patch.object(self.electron.urllib.request, 'urlopen') as fetch:
            fetch.return_value = BytesIO(b'{"version":"50.0.0"}')
            self.assertEqual(self.electron.selected_version(root, online=False), '49.9.10')
            fetch.assert_not_called()
            self.assertEqual(self.electron.selected_version(root), '50.0.0')
            self.assertEqual(self.electron.selected_version(root), '50.0.0')
            fetch.assert_called_once()
            fetch.return_value = BytesIO(b'{"version":"51.0.0-beta.1"}')
            self.assertEqual(self.electron.selected_version(root, refresh=True), '49.9.10')
            fetch.side_effect = OSError('オフライン')
            self.assertEqual(self.electron.selected_version(root, refresh=True), '49.9.10')

    def test_照合済みのZIPだけを再利用(self):
        root = self.作品を用意('鈴鹿ラリー')
        package = root / 'node_modules/electron'
        package.mkdir(parents=True)
        (package / 'package.json').write_bytes(b'{"version":"45.8.3"}')
        self.cache.mkdir()
        archive = self.cache / 'electron-v45.8.3-win32-x64.zip'
        with ZipFile(archive, 'w') as bundle:
            bundle.writestr('version', '45.8.3')
            bundle.writestr('electron.exe', b'example')
        checksums = {archive.name: self.reuse.digest(archive)}
        (package / 'checksums.json').write_text(json.dumps(checksums), encoding='utf-8')
        with patch.object(self.electron.subprocess, 'run') as install, \
                patch.object(self.electron, 'cache_archive', return_value=False):
            self.electron.prepare(root, 'node', '45.8.3', {}, Mock(), Mock())
            install.assert_not_called()
            self.assertEqual((package / 'dist/electron.exe').read_bytes(), b'example')
            archive.write_bytes(b'broken')
            self.electron.prepare(root, 'node', '45.8.3', {}, Mock(), Mock())
            install.assert_called_once()
