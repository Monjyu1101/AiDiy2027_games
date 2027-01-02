"""5作品の共通 CLI。実際の処理は各作品の Python スクリプトに任せる。"""
import argparse
import json
import os
from pathlib import Path
import stat
import subprocess
import sys


ルート = Path(__file__).resolve().parent
# package.json の name と、フォルダー名を兼ねる productName。
作品名 = {
    "suzuka-rally": "鈴鹿ラリー",
    "suzuka-rider": "鈴鹿ライダー",
    "dogfighter": "ドッグファイター",
    "pinballer": "ピンボーラー",
    "under-fantasy": "アンダーファンタジー",
}
全作品 = tuple(作品名)


def _write(message, color, stream=None):
    stream = sys.stdout if stream is None else stream
    if stream.isatty() and "NO_COLOR" not in os.environ:
        message = f"\033[{color}m{message}\033[0m"
    print(message, file=stream, flush=True)


def header(message):
    print(flush=True)
    for line in ("=" * 60, message, "=" * 60):
        _write(line, 97)
    print(flush=True)


def info(message):
    _write(f"[INFO] {message}", 92)


def ok(message):
    _write(f"[OK] {message}", 94)


def warn(message):
    _write(f"[WARN] {message}", 93)


def error(message):
    _write(f"[NG] {message}", 91, sys.stderr)


def 共通引数(説明):
    一覧 = "\n".join(f"  {name}（{key}）" for key, name in 作品名.items())
    parser = argparse.ArgumentParser(
        description=説明, allow_abbrev=False, formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=f"対象作品\n{一覧}",
    )
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--auto", action="store_true", help="確認を省略して全作品を実行")
    group.add_argument("--target", metavar="作品名", choices=("all", *作品名, *作品名.values()),
                       help="確認を省略して作品名または package.json の name で指定（all は全作品）")
    return parser


def 確認(質問, 選択肢, 既定):
    while True:
        try:
            答え = input(質問).strip().lower() or 既定
        except EOFError:
            return None
        if 答え in 選択肢:
            return 答え
        info("表示されている選択肢を入力してください。")


def 対象確認(操作, 候補=全作品):
    選択 = 確認(f"{操作}しますか？ y/n/[a]auto ? ", ("y", "n", "a"), "a")
    if 選択 == "a":
        return 候補
    if 選択 != "y":
        return ()
    選択済み = []
    for key in 候補:
        答え = 確認(f"{作品名[key]} [Y]/n ? ", ("y", "n"), "y")
        if 答え is None:
            return ()
        if 答え == "y":
            選択済み.append(key)
    return tuple(選択済み)


def 対象選択(args, 操作, *, 確認のみ=False):
    if args.target and args.target != "all":
        return tuple(key for key, name in 作品名.items() if args.target in (key, name))
    if args.auto or args.target == "all" or 確認のみ:
        return 全作品
    info(f"{操作}対象:")
    for 番号, name in enumerate(作品名.values(), 1):
        info(f"  {番号}. {name}")
    print(flush=True)
    return 対象確認(操作)


def 作品フォルダー(key, スクリプト):
    """別の作業場所や、取り違えた作品でスクリプトを実行しない。"""
    folder = ルート / 作品名[key]
    manifest = folder / "package.json"
    for path in dict.fromkeys((folder, manifest, folder / "_setup.py", folder / "_reuse.py",
                               folder / "_electron.py", folder / スクリプト)):
        info = path.lstat()
        通常の種類 = stat.S_ISDIR(info.st_mode) if path == folder else stat.S_ISREG(info.st_mode)
        if (not 通常の種類 or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
                or path.resolve(strict=True) != path):
            raise ValueError(f"通常の作品フォルダーとファイルを指定してください。{path}")
    package = json.loads(manifest.read_text(encoding="utf-8-sig"))
    if not isinstance(package, dict) or (package.get("name"), package.get("productName")) != (key, folder.name):
        raise ValueError(f"作品名と package.json が一致しません。{folder}")
    return folder


def 一括実行(対象, 操作, スクリプト, *オプション, 事前確認=False):
    if not 対象:
        info("対象が選択されていないため、何も実行しません。")
        return 0
    失敗 = []
    for key in 対象:
        name = 作品名[key]
        if not 事前確認:
            if スクリプト == "_cleanup.py":
                info(f"対象: {name}")
            else:
                header(f"{name} {操作}")
        try:
            folder = 作品フォルダー(key, スクリプト)
            if not 事前確認:
                info(f"作業ディレクトリ: {folder}")
            # 作品ごとに同名の _setup.py があるため、別プロセス・作品直下で実行する。
            subprocess.run([sys.executable, "-B", "-X", "utf8", スクリプト, *オプション],
                           cwd=folder, check=True, stdout=subprocess.DEVNULL if 事前確認 else None)
        except (OSError, ValueError, subprocess.CalledProcessError) as exc:
            if isinstance(exc, subprocess.CalledProcessError):
                詳細 = f"{Path(sys.executable).name} が異常終了しました（終了コード {exc.returncode}）。"
                if スクリプト != "_cleanup.py":
                    詳細 += f"「{name} {操作}」の出力を確認してください。"
            else:
                詳細 = str(exc)
            error(f"{name}: {詳細}")
            if 操作 == "ビルド":
                要約 = " ".join(詳細.splitlines()[:2])
                失敗.append(f"{name}: {要約[:239] + '…' if len(要約) > 240 else 要約}")
            else:
                失敗.append(name)
    if 失敗:
        if 操作 == "ビルド":
            error("Games ビルド結果: 失敗した作品")
            for 内容 in 失敗:
                error(内容)
        else:
            error(f"{操作}に失敗しました: {' / '.join(失敗)}")
        return 1
    if not 事前確認:
        ok(f"Games {操作}が完了しました。")
    return 0


def 起動(main):
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure") and not stream.isatty():
            stream.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
    try:
        return main()
    except KeyboardInterrupt:
        error("中断しました。")
        return 130
