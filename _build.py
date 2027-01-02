"""Windows x64 用の単体 EXE を各作品の bin フォルダーに作成する。"""
import sys

sys.dont_write_bytecode = True
from _games import header, 一括実行, 共通引数, 対象選択, 起動


def main():
    parser = 共通引数(__doc__)
    parser.add_argument("--verify", action="store_true", help="既存の EXE を再利用する場合も起動・操作を検証")
    parser.add_argument("--force", action="store_true", help="ソースに変更がなくても EXE を再作成")
    args = parser.parse_args()
    header("Games ビルド")
    対象 = 対象選択(args, "ビルド")
    オプション = ["--verify"] if args.verify else []
    if args.force:
        オプション.append("--force")
    return 一括実行(対象, "ビルド", "_build.py", *オプション)


if __name__ == "__main__":
    sys.exit(起動(main))
