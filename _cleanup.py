"""各作品の生成物と開発用の依存関係を削除する。動画やレポートは dist に残す。"""
import sys

sys.dont_write_bytecode = True
from _games import error, header, info, 一括実行, 共通引数, 対象選択, 起動


def main():
    parser = 共通引数(__doc__)
    parser.add_argument("--dry-run", action="store_true", help="削除予定の表示のみ（指定なしは全作品）")
    args = parser.parse_args()
    header("Games クリーンアップ")
    if args.dry_run:
        info("削除予定のファイルとフォルダーを表示します。削除は行いません。")
    else:
        info("選択した作品の配布用 EXE・Windows 版 ZIP・展開版・node_modules・.check 内の記録を削除します。")
    対象 = 対象選択(args, "クリーンアップ", 確認のみ=args.dry_run)
    if args.dry_run:
        return 一括実行(対象, "削除予定の確認", "_cleanup.py", "--dry-run")
    # どれかの作品で削除先が不正なら、他の作品も削除に着手しない。
    if 対象 and 一括実行(対象, "削除先の事前確認", "_cleanup.py", "--dry-run", 事前確認=True):
        error("削除先を確認できないため、全作品の削除を中止しました。")
        return 1
    return 一括実行(対象, "クリーンアップ", "_cleanup.py")


if __name__ == "__main__":
    sys.exit(起動(main))
