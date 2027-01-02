"""Windows 版ゲームの開発環境を準備する。対話時は続けて EXE を作る作品も選択できる。"""
import sys

sys.dont_write_bytecode = True
from _games import header, info, warn, 一括実行, 作品名, 共通引数, 対象確認, 対象選択, 起動


def main():
    parser = 共通引数(__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="環境の確認のみ（指定なしは全作品）")
    group.add_argument("--force", action="store_true", help="依存パッケージを再導入")
    args = parser.parse_args()
    操作 = "環境確認" if args.check else "セットアップ"
    header(f"Games {操作}")
    対象 = 対象選択(args, 操作, 確認のみ=args.check)
    ビルド対象 = ()
    if 対象 and not (args.auto or args.target or args.check):
        一覧 = "、".join(作品名[key] for key in 対象)
        info(f"ビルド対象は {一覧} です。")
        info("セットアップ後に各作品の bin フォルダーに単体 EXE を作成します。")
        ビルド対象 = 対象確認("ビルド", 対象)
    オプション = ["--check"] if args.check else ["--force"] if args.force else []
    結果 = 一括実行(対象, 操作, "_setup.py", *オプション)
    if ビルド対象:
        if 結果:
            warn("セットアップに失敗したため、ビルドを見送ります。")
        else:
            header("Games ビルド")
            return 一括実行(ビルド対象, "ビルド", "_build.py")
    return 結果


if __name__ == "__main__":
    sys.exit(起動(main))
