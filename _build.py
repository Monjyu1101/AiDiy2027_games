"""Windows x64 用の単体 EXE を各作品の bin フォルダーに作成する。"""
import sys

sys.dont_write_bytecode = True
from _games import 一括実行, 共通引数, 対象選択, 起動


def main():
    parser = 共通引数(__doc__)
    parser.add_argument("--verify", action="store_true", help="完成した EXE を起動・検証してから配置")
    args = parser.parse_args()
    対象 = 対象選択(args, "EXE ビルド")
    オプション = ["--verify"] if args.verify else []
    return 一括実行(対象, "EXE ビルド", "_build.py", *オプション)


if __name__ == "__main__":
    sys.exit(起動(main))
