"""共通コマンドを仮の作品フォルダーで検証する。実際の作品の生成物には触れない。"""
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import _build
import _cleanup
import _games
import _setup


class 共通コマンド(unittest.TestCase):
    def setUp(self):
        作業 = tempfile.TemporaryDirectory()
        self.addCleanup(作業.cleanup)
        self.root = Path(作業.name).resolve()
        self.作品 = []
        for name in _games.作品名.values():
            folder = self.root / name
            folder.mkdir()
            self.作品.append(folder)
            for file in ("package.json", "_setup.py", "_build.py", "_cleanup.py"):
                shutil.copyfile(_games.ルート / name / file, folder / file)
            # 作品側の project() が存在を確認するファイル。ゲーム本体や依存は不要。
            for file in ("electron/main.cjs", "electron/preload.cjs", "electron/identity.cjs",
                         "index.html", "src/app.js", "src/controller.js", "tools/package.mjs"):
                path = folder / file
                path.parent.mkdir(exist_ok=True)
                path.touch()
        置換 = patch.object(_games, "ルート", self.root)
        置換.start()
        self.addCleanup(置換.stop)

    def 実行(self, module, *args, 入力=()):
        with patch("sys.argv", [module.__file__, *args]), patch("builtins.input", side_effect=入力):
            with redirect_stdout(StringIO()), redirect_stderr(StringIO()):
                return module.main()

    def test_対象指定と引数の転送(self):
        with patch("subprocess.run") as run:
            self.assertEqual(self.実行(_setup, "--target", "鈴鹿ラリー", "--force"), 0)
            self.assertEqual(run.call_count, 1)
            self.assertEqual(run.call_args.args[0][-2:], ["_setup.py", "--force"])
            self.assertEqual(run.call_args.kwargs["cwd"], self.root / "鈴鹿ラリー")
            self.assertEqual(self.実行(_build, "--target", "dogfighter", "--verify"), 0)
            self.assertEqual(run.call_args.args[0][-2:], ["_build.py", "--verify"])
            self.assertEqual(run.call_args.kwargs["cwd"], self.root / "ドッグファイター")

    def test_対話ビルドは選んだ作品のみ(self):
        with patch("subprocess.run") as run:
            self.assertEqual(self.実行(_setup, 入力=["y", "y", "n", "n", "n", "n", "a"]), 0)
            self.assertEqual([c.args[0][-1] for c in run.call_args_list], ["_setup.py", "_build.py"])
            self.assertTrue(all(c.kwargs["cwd"] == self.作品[0] for c in run.call_args_list))

    def test_準備失敗時は他の作品も確認しビルドを見送る(self):
        with patch("subprocess.run", side_effect=subprocess.CalledProcessError(1, "python")) as run:
            self.assertEqual(self.実行(_setup, 入力=["", ""]), 1)
            self.assertEqual(run.call_count, len(self.作品))
            self.assertTrue(all(c.args[0][-1] == "_setup.py" for c in run.call_args_list))

    def test_既定の中止と誤指定(self):
        with patch("subprocess.run") as run:
            self.assertEqual(self.実行(_cleanup, 入力=[""]), 0)
            for args in (("--target", "../"), ("--auto", "--target", "all"), ("--aut",)):
                with self.assertRaises(SystemExit):
                    self.実行(_cleanup, *args)
            run.assert_not_called()

    def test_別作品の不整合があれば削除前に止まる(self):
        cache = self.作品[0] / ".check"
        cache.mkdir()
        (self.作品[-1] / "package.json").write_text("{}", encoding="utf-8")
        self.assertEqual(self.実行(_cleanup, "--auto"), 1)
        self.assertTrue(cache.is_dir())

    def test_削除範囲と再実行(self):
        game, other = self.作品[:2]
        output = game / "bin" / (game.name + ".exe")
        report = game / "dist" / "記録.mp4"
        kept = other / ".check" / "画像.png"
        for path in (output, report, kept):
            path.parent.mkdir()
            path.touch()
        self.assertEqual(self.実行(_cleanup, "--target", game.name, "--dry-run"), 0)
        self.assertTrue(output.exists())
        for _ in range(2):
            self.assertEqual(self.実行(_cleanup, "--target", game.name), 0)
            self.assertFalse(output.exists())
            self.assertTrue(report.exists())
            self.assertTrue(kept.exists())


if __name__ == "__main__":
    unittest.main()
