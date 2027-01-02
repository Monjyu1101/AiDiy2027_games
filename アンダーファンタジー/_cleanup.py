# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""ゲームの生成物を削除し、ソース、素材、テスト、文書を残す。"""
import argparse
import shutil
import sys

sys.dont_write_bytecode = True
from _setup import ROOT, info, local_directory, local_file, ok, project, run_cli

# bin と dist にはユーザーの動画やレポートが入るため、再生成できる名前だけを扱う。
OUTPUTS = ('.check', 'node_modules', '__pycache__', '.pytest_cache')
LOGS = ('npm-debug.log', 'electron_debug.log', 'debug.log')


def targets():
    name = project()['productName']
    out = local_directory('bin')
    dist = local_directory('dist')
    files = [
        local_file(out, name + '.exe'),
        local_file(dist, name + '-win-x64.zip'),
        local_file(dist, name + '-win-x64.zip.sha256'),
        *(local_file(ROOT, n) for n in LOGS),
    ]
    folders = [local_directory(name, parent=dist), *(local_directory(n) for n in OUTPUTS)]
    return [path for path in files + folders if path.exists()]


def cleanup(*, dry_run=False):
    # 全項目を先に検査する。1件でも不正なら何も削除しない。
    items = targets()
    if not items:
        info('削除対象はありません。')
        return
    for path in items:
        info(f'{"削除予定" if dry_run else "削除します"}: {path}')
        if dry_run:
            continue
        try:
            if path.is_dir():
                shutil.rmtree(local_directory(path.name, parent=path.parent))
            else:
                local_file(path.parent, path.name).unlink()
        except PermissionError as exc:
            raise RuntimeError('ゲームとデバッグ画面を閉じて再実行してください。' + str(exc)) from exc
    if not dry_run:
        for folder in ('bin', 'dist'):
            path = local_directory(folder)
            if path.is_dir() and not any(path.iterdir()):
                path.rmdir()
        ok('クリーンアップが完了しました。開発環境は python _setup.py で復元できます。')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dry-run', action='store_true', help='削除対象を表示するだけで変更しない')
    cleanup(dry_run=parser.parse_args().dry_run)


if __name__ == '__main__':
    raise SystemExit(run_cli(main))
