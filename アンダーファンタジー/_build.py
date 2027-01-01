"""Windows x64 用の配布ファイル bin/<作品名>.exe を1本作成する。"""
import argparse
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from zipfile import BadZipFile, ZipFile

sys.dont_write_bytecode = True
from _setup import ROOT, environment, local_directory, local_file, project, run_cli, setup


def compiler():
    framework = Path(os.environ.get('SystemRoot', r'C:\Windows')) / 'Microsoft.NET'
    for folder in ('Framework64', 'Framework'):
        csc = framework / folder / 'v4.0.30319' / 'csc.exe'
        if csc.is_file() and (csc.parent / 'System.IO.Compression.FileSystem.dll').is_file():
            return csc
    raise RuntimeError('Windows の .NET Framework 4.8 と csc.exe を確認してください。')


def verify_archive(folder, archive):
    """ZIP 内の日本語ファイル名、一覧、展開後の内容を原本と照合する。"""
    files = {f.relative_to(folder.parent).as_posix(): f for f in folder.rglob('*') if f.is_file()}
    with ZipFile(archive) as bundle:
        entries = [entry for entry in bundle.infolist() if not entry.is_dir()]
        if len(files) != len(entries) or set(files) != {item.filename for item in entries}:
            raise RuntimeError('ZIP 内のファイル一覧が配布フォルダーと一致しません。')
        for entry in entries:
            with bundle.open(entry) as stored, files[entry.filename].open('rb') as original:
                while True:
                    chunk = original.read(1024 * 1024)
                    if stored.read(1024 * 1024) != chunk:
                        raise RuntimeError(f'ZIP 内のファイルが一致しません。{entry.filename}')
                    if not chunk:
                        break
    print(f'ZIP の {len(files)} ファイルを照合しました。', flush=True)


def build(*, verify=False):
    package = project()
    out = local_directory('bin')
    work = local_directory('.check')
    name = package['productName']
    target = local_file(out, name + '.exe')
    version = package['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise ValueError(f'バージョンを確認してください。{version}')
    csc = compiler()
    node = setup()
    work.mkdir(exist_ok=True)
    env = environment()

    # 旧ビルドや開発用プロファイルが混入しないよう、毎回空の作業先を使う。
    with tempfile.TemporaryDirectory(prefix='compile-', dir=work) as folder:
        stage = Path(folder)
        print('ゲームと Electron をまとめ、全ファイルを照合します。', flush=True)
        subprocess.run([node, 'tools/package.mjs', '--zip', '--stage=' + stage.name],
                       cwd=ROOT, env=env, check=True)
        archive = stage / (name + '-win-x64.zip')
        try:
            verify_archive(stage / name, archive)
        except BadZipFile as exc:
            raise RuntimeError('データが破損しているため ZIP を読み込めません。') from exc
        binary = stage / target.name
        (stage / 'Version.cs').write_text(
            f'[assembly: System.Reflection.AssemblyVersion("{version}.0")]\n'
            f'[assembly: System.Reflection.AssemblyFileVersion("{version}.0")]\n'
            f'internal static class GameInfo {{ public const string Product = "{name}"; }}\n',
            encoding='utf-8')
        print('配布用 EXE を作成します。', flush=True)
        subprocess.run([
            str(csc), '/nologo', '/target:winexe', '/platform:x64', '/optimize+',
            '/codepage:65001', '/out:' + binary.name,
            '/win32icon:' + str(ROOT / 'assets/icons/icon.ico'),
            '/reference:System.IO.Compression.dll',
            '/reference:System.IO.Compression.FileSystem.dll',
            '/reference:System.Windows.Forms.dll',
            '/reference:System.Drawing.dll',
            '/resource:' + archive.name + ',Game.zip',
            'Version.cs', str(ROOT / 'tools/build/portable.cs'), str(ROOT / 'tools/build/launch-card.cs'),
        ], cwd=stage, env=env, check=True)
        if binary.stat().st_size <= archive.stat().st_size:
            raise RuntimeError('ゲームの埋め込みを確認できません。')
        if verify:
            print('単体 EXE で起動・操作テストを実行します。', flush=True)
            # Keep the packaged check and its temporary profile separate from source tests.
            result = subprocess.run([str(binary), '--verify', '--launch-card', *package['game']['verifyArgs']],
                                    env=env, cwd=stage, timeout=480)
            log = stage / '.check' / 'run.log'
            report = log.read_text(encoding='utf-8') if log.is_file() else ''
            preview = stage / '.check' / 'launch.png'
            if preview.is_file():
                (work / 'launch.png').write_bytes(preview.read_bytes())
            elif not result.returncode:
                raise RuntimeError('起動画面の検証に失敗しました。')
            if result.returncode or report.rstrip().splitlines()[-1:] != ['PASS']:
                raise RuntimeError('単体 EXE の検証に失敗しました。\n' + report[-1600:])
            print('単体 EXE の動作確認に合格しました。', flush=True)
        # ここまで失敗しても、既存の完成版には触れない。
        local_directory('bin').mkdir(exist_ok=True)
        try:
            binary.replace(local_file(out, target.name))
        except PermissionError as exc:
            raise RuntimeError(f'配布版 {target.name} を閉じて再実行してください。') from exc
    print(f'完成  {target}  ({target.stat().st_size / 1048576:.1f} MiB)')
    print('配布するときは、この EXE だけをコピーできます。')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify', action='store_true', help='生成した EXE を動作確認してから置き換える')
    build(verify=parser.parse_args().verify)


if __name__ == '__main__':
    raise SystemExit(run_cli(main))
