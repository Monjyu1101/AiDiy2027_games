# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""ゲームのソースをローカルの Electron でデバッグ実行する。"""
import argparse
import subprocess
import sys
from threading import Thread

sys.dont_write_bytecode = True
from _setup import ELECTRON, ROOT, environment, local_directory, run_cli, setup


def start(args):
    work = local_directory('.check')
    testing = '--verify' in args or '--bench' in args
    profile = 'visible-profile' if '--playtest' in args else 'profile' if testing else 'debug-profile'
    local_directory(profile, parent=work)
    setup()
    if testing:
        print('ゲームの動作確認を実行します。ログは .check/run.log に保存します。', flush=True)
    else:
        print('ゲームをデバッグ実行します。Ctrl+Shift+I で開発者ツール、Ctrl+R で再読み込み。', flush=True)
    # Windows の GUI 版 Electron のログをコンソールへ明示的に接続する。
    return subprocess.Popen([str(ELECTRON), '.', '--game-debug', *args],
                            cwd=ROOT, env=environment(), stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace')


def show_output(stream):
    for line in stream:
        print(line, end='', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False,
                                     epilog='--demo、--fullscreen、--verify なども本体に渡せます。')
    parser.add_argument('--no-devtools', action='store_true', help='開発者ツールを最初は閉じておく')
    options, args = parser.parse_known_args()
    if options.no_devtools:
        args.append('--no-devtools')
    with start(args) as process:
        reader = Thread(target=show_output, args=(process.stdout,), daemon=True)
        reader.start()
        try:
            code = process.wait()
            reader.join()
            if '--verify' in args:
                print('動作確認に合格しました。' if code == 0 else '動作確認に失敗しました。.check/run.log を確認してください。', flush=True)
        except KeyboardInterrupt:
            if process.poll() is None:
                process.terminate()
            raise
    return code if code >= 0 else 128 - code


if __name__ == '__main__':
    raise SystemExit(run_cli(main))
