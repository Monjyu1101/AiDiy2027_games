"""Windows 版ゲームの開発環境を準備する。対話時は続けて EXE を作る作品も選択できる。"""
import sys

sys.dont_write_bytecode = True
from _games import 一括実行, 共通引数, 対象確認, 対象選択, 起動


def main():
    parser = 共通引数(__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="環境の確認のみ（指定なしは全作品）")
    group.add_argument("--force", action="store_true", help="依存パッケージを再導入")
    args = parser.parse_args()
    操作 = "環境確認" if args.check else "セットアップ"
    対象 = 対象選択(args, 操作, 確認のみ=args.check)
    ビルド対象 = ()
    if 対象 and not (args.auto or args.target or args.check):
        ビルド対象 = 対象確認("セットアップ後に EXE をビルド", 対象)
    オプション = ["--check"] if args.check else ["--force"] if args.force else []
    結果 = 一括実行(対象, 操作, "_setup.py", *オプション)
    if ビルド対象 and not 結果:
        return 一括実行(ビルド対象, "EXE ビルド", "_build.py")
    return 結果


if __name__ == "__main__":
    sys.exit(起動(main))
