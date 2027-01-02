"""共通コマンドを仮の作品フォルダーで検証する。実際の作品の生成物には触れない。"""
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import _build
import _cleanup
import _games
import _setup


class メッセージ(unittest.TestCase):
    def test_端末の色と標準エラー(self):
        with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
            with patch.object(out, "isatty", return_value=True), patch.object(err, "isatty", return_value=True):
                with patch.object(_games.os, "environ", {}):
                    _games.header("Games ビルド")
                    _games.info("開始")
                    _games.ok("完了")
                    _games.warn("警告")
                    _games.error("失敗")
                with patch.object(_games.os, "environ", {"NO_COLOR": ""}):
                    _games.info("色なし")
                    _games.error("色なし")
        self.assertIn("\033[97mGames ビルド\033[0m\n", out.getvalue())
        self.assertIn("\033[92m[INFO] 開始\033[0m\n", out.getvalue())
        self.assertIn("\033[94m[OK] 完了\033[0m\n", out.getvalue())
        self.assertTrue(out.getvalue().endswith("\033[93m[WARN] 警告\033[0m\n[INFO] 色なし\n"))
        self.assertEqual(err.getvalue(), "\033[91m[NG] 失敗\033[0m\n[NG] 色なし\n")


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
            for file in ("package.json", "_setup.py", "_build.py", "_cleanup.py", "_reuse.py", "_electron.py"):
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
        with patch("sys.argv", [module.__file__, *args]), patch("builtins.input", side_effect=入力) as read:
            with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
                結果 = module.main()
        self.質問 = [call.args[0] for call in read.call_args_list]
        self.表示 = out.getvalue()
        self.エラー = err.getvalue()
        return 結果

    def test_対話の見出しと中止(self):
        for module, 操作 in ((_setup, "セットアップ"), (_build, "ビルド"), (_cleanup, "クリーンアップ")):
            with self.subTest(操作=操作), patch("subprocess.run") as run:
                self.assertEqual(self.実行(module, 入力=["?", "n"]), 0)
                self.assertEqual(self.質問, [f"{操作}しますか？ y/n/[a]auto ? "] * 2)
                線 = "=" * 60
                self.assertTrue(self.表示.startswith(f"\n{線}\nGames {操作}\n{線}\n\n"))
                self.assertIn("[INFO] 表示されている選択肢を入力してください。", self.表示)
                self.assertIn("[INFO] 対象が選択されていないため、何も実行しません。", self.表示)
                self.assertNotIn("[OK]", self.表示)
                self.assertNotIn("\033[", self.表示)
                self.assertEqual(self.エラー, "")
                run.assert_not_called()

    def test_対象指定と引数の転送(self):
        with patch("subprocess.run") as run:
            self.assertEqual(self.実行(_setup, "--target", "鈴鹿ラリー", "--force"), 0)
            self.assertEqual(run.call_count, 1)
            self.assertEqual(run.call_args.args[0][-2:], ["_setup.py", "--force"])
            self.assertEqual(run.call_args.kwargs["cwd"], self.root / "鈴鹿ラリー")
            self.assertEqual(self.実行(_build, "--target", "dogfighter", "--verify"), 0)
            self.assertEqual(run.call_args.args[0][-2:], ["_build.py", "--verify"])
            self.assertEqual(run.call_args.kwargs["cwd"], self.root / "ドッグファイター")
            self.assertEqual(self.実行(_build, "--target", "pinballer", "--verify", "--force"), 0)
            self.assertEqual(run.call_args.args[0][-3:], ["_build.py", "--verify", "--force"])

    def test_対話ビルドは選んだ作品のみ(self):
        with patch("subprocess.run") as run:
            self.assertEqual(self.実行(_setup, 入力=["y", "y", "n", "n", "n", "n", "a"]), 0)
            self.assertEqual([c.args[0][-1] for c in run.call_args_list], ["_setup.py", "_build.py"])
            self.assertTrue(all(c.kwargs["cwd"] == self.作品[0] for c in run.call_args_list))
            self.assertEqual(self.質問[1:-1], [f"{name} [Y]/n ? " for name in _games.作品名.values()])
            self.assertEqual(self.質問[-1], "ビルドしますか？ y/n/[a]auto ? ")
            self.assertIn("[INFO] ビルド対象は 鈴鹿ラリー です。", self.表示)
            self.assertIn(f"[INFO] 作業ディレクトリ: {self.作品[0]}", self.表示)
            self.assertLess(self.表示.index("[OK] Games セットアップが完了しました。"),
                            self.表示.index("\nGames ビルド\n"))
            self.assertIn("[OK] Games ビルドが完了しました。", self.表示)

    def test_準備失敗時は他の作品も確認しビルドを見送る(self):
        with patch("subprocess.run", side_effect=subprocess.CalledProcessError(1, "python")) as run:
            self.assertEqual(self.実行(_setup, 入力=["", ""]), 1)
            self.assertEqual(run.call_count, len(self.作品))
            self.assertTrue(all(c.args[0][-1] == "_setup.py" for c in run.call_args_list))
            self.assertIn("[WARN] セットアップに失敗したため、ビルドを見送ります。", self.表示)
            self.assertIn("[NG] セットアップに失敗しました:", self.エラー)
            self.assertIn("終了コード 1", self.エラー)
            self.assertNotIn("[OK]", self.表示)

    def test_クリーンアップはEnterで全作品を事前確認してから削除(self):
        with patch("subprocess.run") as run:
            self.assertEqual(self.実行(_cleanup, 入力=[""]), 0)
            self.assertEqual(self.質問, ["クリーンアップしますか？ y/n/[a]auto ? "])
            self.assertEqual([c.kwargs["cwd"] for c in run.call_args_list], self.作品 * 2)
            self.assertEqual([c.args[0][-1] for c in run.call_args_list],
                             ["--dry-run"] * len(self.作品) + ["_cleanup.py"] * len(self.作品))

    def test_入力終了と誤指定では削除しない(self):
        with patch("subprocess.run") as run:
            self.assertEqual(self.実行(_cleanup, 入力=[EOFError]), 0)
            for args in (("--target", "../"), ("--auto", "--target", "all"), ("--aut",)):
                with self.assertRaises(SystemExit):
                    self.実行(_cleanup, *args)
            run.assert_not_called()

    def test_ビルド失敗時は対象を末尾に表示(self):
        with patch("subprocess.run", side_effect=subprocess.CalledProcessError(2, "python")):
            self.assertEqual(self.実行(_build, "--target", "dogfighter"), 1)
        末尾 = self.エラー.splitlines()[-2:]
        self.assertEqual(末尾[0], "[NG] Games ビルド結果: 失敗した作品")
        self.assertTrue(末尾[1].startswith("[NG] ドッグファイター: "))
        self.assertIn("終了コード 2", 末尾[1])
        self.assertNotIn("[OK]", self.表示)

    def test_別作品の不整合があれば削除前に止まる(self):
        cache = self.作品[0] / ".check"
        cache.mkdir()
        (self.作品[-1] / "package.json").write_text("{}", encoding="utf-8")
        self.assertEqual(self.実行(_cleanup, "--auto"), 1)
        self.assertIn("[NG] 削除先を確認できないため、全作品の削除を中止しました。", self.エラー)
        self.assertTrue(cache.is_dir())

    def test_削除範囲と再実行(self):
        game, other = self.作品[:2]
        # 一括コマンドと作品側の標準出力を同じログで確認する。
        for module in (_games, _cleanup):
            shutil.copyfile(module.__file__, self.root / Path(module.__file__).name)

        def 実行(*args):
            result = subprocess.run(
                [sys.executable, "-B", "-X", "utf8", "_cleanup.py", "--target", game.name, *args],
                cwd=self.root, capture_output=True, encoding="utf-8", check=True,
            )
            self.assertEqual(result.stderr, "")
            self.assertNotIn("\033[", result.stdout)
            return result.stdout

        output = game / "bin" / (game.name + ".exe")
        report = game / "dist" / "記録.mp4"
        kept = other / ".check" / "画像.png"
        for path in (output, report, kept):
            path.parent.mkdir()
            path.touch()
        予定 = 実行("--dry-run")
        self.assertIn("[INFO] 対象: 鈴鹿ラリー", 予定)
        self.assertIn(f"[INFO] 削除予定: {output}", 予定)
        self.assertIn("[OK] Games 削除予定の確認が完了しました。", 予定)
        self.assertNotIn("クリーンアップが完了", 予定)
        self.assertTrue(output.exists())
        for 内容 in (f"削除します: {output}", "削除対象はありません。"):
            結果 = 実行()
            self.assertIn(f"[INFO] {内容}", 結果)
            self.assertNotIn("削除予定:", 結果)
            self.assertIn("[OK] Games クリーンアップが完了しました。", 結果)
            self.assertFalse(output.exists())
            self.assertTrue(report.exists())
            self.assertTrue(kept.exists())


if __name__ == "__main__":
    unittest.main()
