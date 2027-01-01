"""5作品の共通 CLI。実際の処理は各作品の Python スクリプトに任せる。"""
import argparse
import json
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


def 共通引数(説明):
    一覧 = "\n".join(f"  {name}（{key}）" for key, name in 作品名.items())
    parser = argparse.ArgumentParser(
        description=説明, allow_abbrev=False, formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=f"対象作品\n{一覧}",
    )
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--auto", action="store_true", help="全作品を確認なしで処理")
    group.add_argument("--target", metavar="作品名", choices=("all", *作品名, *作品名.values()),
                       help="作品名または package.json の name で指定（all は全作品）")
    return parser


def 確認(質問, 選択肢, 既定):
    while True:
        try:
            答え = input(質問).strip().lower() or 既定
        except EOFError:
            return None
        if 答え in 選択肢:
            return 答え
        print("表示された選択肢を入力してください。")


def 対象確認(操作, 候補=全作品, *, 既定="a"):
    表示 = "[a] 全作品 / y 個別選択 / n 中止" if 既定 == "a" else "a 全作品 / y 個別選択 / [n] 中止"
    print(f"対象候補  {'、'.join(作品名[key] for key in 候補)}")
    選択 = 確認(f"{操作}しますか？ {表示} > ", ("a", "y", "n"), 既定)
    if 選択 == "a":
        return 候補
    if 選択 != "y":
        return ()
    選択済み = []
    for key in 候補:
        答え = 確認(f"  {作品名[key]} [y] / n > ", ("y", "n"), "y")
        if 答え is None:
            return ()
        if 答え == "y":
            選択済み.append(key)
    return tuple(選択済み)


def 対象選択(args, 操作, *, 確認のみ=False, 既定="a"):
    if args.target and args.target != "all":
        return tuple(key for key, name in 作品名.items() if args.target in (key, name))
    if args.auto or args.target == "all" or 確認のみ:
        return 全作品
    return 対象確認(操作, 既定=既定)


def 作品フォルダー(key, スクリプト):
    """別の作業場所や、取り違えた作品でスクリプトを実行しない。"""
    folder = ルート / 作品名[key]
    manifest = folder / "package.json"
    for path in dict.fromkeys((folder, manifest, folder / "_setup.py", folder / スクリプト)):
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
        print("対象が選択されていないため、何も実行しません。")
        return 0
    失敗 = []
    for key in 対象:
        name = 作品名[key]
        if not 事前確認:
            print(f"\n=== {name}  {操作} ===", flush=True)
        try:
            folder = 作品フォルダー(key, スクリプト)
            if not 事前確認:
                print(f"作業フォルダー  {folder}", flush=True)
            # 作品ごとに同名の _setup.py があるため、別プロセス・作品直下で実行する。
            subprocess.run([sys.executable, "-B", "-X", "utf8", スクリプト, *オプション],
                           cwd=folder, check=True, stdout=subprocess.DEVNULL if 事前確認 else None)
        except (OSError, ValueError, subprocess.CalledProcessError) as exc:
            失敗.append(name)
            print(f"[{name}] {操作}に失敗しました。{exc}", file=sys.stderr, flush=True)
    if 失敗:
        print(f"{操作}失敗  {'、'.join(失敗)}", file=sys.stderr)
        return 1
    if not 事前確認:
        print(f"\n{操作}完了（{len(対象)}作品）")
    return 0


def 起動(main):
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure") and not stream.isatty():
            stream.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
    try:
        return main()
    except KeyboardInterrupt:
        print("\n中断しました。", file=sys.stderr)
        return 130
