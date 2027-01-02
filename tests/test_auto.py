"""公開先へ接続せず、一時 Git リポジトリと本物の CMD で自動実行を確認する。"""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from _games import ルート, 作品名


@unittest.skipUnless(os.name == "nt" and shutil.which("git"), "Windows と Git が必要です")
class 自動実行(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.base = Path(folder.name).resolve()
        self.origin = self.base / "origin"
        self.origin.mkdir()
        self.home = self.base / "日本語 & Games!"
        self.home.mkdir()
        self.repo = self.home / "AiDiy2027_games"
        self.env = {**os.environ, "USERPROFILE": str(self.home), "TEMP": str(self.base),
                    "TMP": str(self.base), "TMPDIR": str(self.base),
                    "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1",
                    "GIT_ALLOW_PROTOCOL": "file"}
        for key in ("GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY"):
            self.env.pop(key, None)
        self.git(self.origin, "init", "-b", "main")
        source = (ルート / "_auto.bat").read_text(encoding="utf-8")
        for name in 作品名.values():
            self.assertIn(name, source)
        # テスト用コピーの取得 URL だけをローカルに差し替える。
        source = source.replace('URL = f"https://github.com/{REPO}.git"', f'URL = "{self.origin.as_uri()}"')
        self.assertIn(self.origin.as_uri(), source)
        for path in (self.origin, self.home):
            (path / "_auto.bat").write_bytes(source.replace("\n", "\r\n").encode("utf-8"))
        for name in ("_setup.py", "_build.py"):
            (self.origin / name).write_text(
                'import sys\nfrom pathlib import Path\n'
                'with open("calls.log", "a", encoding="utf-8") as stream:\n'
                '    print(Path(__file__).name, *sys.argv[1:], file=stream)\n', encoding="utf-8")
        (self.origin / "_games.py").write_text("# 配布元\n", encoding="utf-8")
        self.commit()

    def git(self, folder, *args):
        return subprocess.check_output(
            ["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", *args],
            cwd=folder, env=self.env, encoding="utf-8", stderr=subprocess.STDOUT,
        ).strip()

    def commit(self):
        self.git(self.origin, "add", ".")
        self.git(self.origin, "commit", "-m", "test")

    def run_batch(self, folder, answers, code=0):
        result = subprocess.run(["cmd.exe", "/d", "/c", "_auto.bat"], cwd=folder, env=self.env,
                                input=answers, capture_output=True, encoding="utf-8", errors="replace", timeout=40)
        self.assertEqual(result.returncode, code, result.stdout + result.stderr)
        return result.stdout + result.stderr

    def test_全回答後に新規取得して更新後のスクリプトを使う(self):
        self.run_batch(self.home, "n\n")
        self.run_batch(self.home, "y\ny\na\n", 130)
        self.assertFalse(self.repo.exists())
        log = self.run_batch(self.home, "\n\n\n\n")
        self.assertLess(log.index("ビルドしますか？"), log.index("リポジトリの新規取得"))
        calls = self.repo / "calls.log"
        self.assertEqual(calls.read_text(encoding="utf-8").splitlines(), ["_setup.py --auto", "_build.py --auto"])
        (self.repo / "_games.py").write_text("# local\n", encoding="utf-8")
        self.git(self.repo, "add", "_games.py")
        (self.repo / "bin").mkdir()
        kept = self.repo / "bin" / "記録.txt"
        kept.write_text("手元", encoding="utf-8")
        (self.repo / "追加.txt").write_text("元のファイル", encoding="utf-8")
        (self.origin / "追加.txt").write_text("最新版", encoding="utf-8")
        (self.origin / "_build.py").write_text('print("新版のビルド")\n', encoding="utf-8")
        (self.origin / "_auto.bat").write_text("@echo off\nexit /b 9\n", encoding="utf-8")
        self.commit()
        log = self.run_batch(self.repo, "y\ny\nn\na\n")
        self.assertIn("新版のビルド", log)
        self.assertEqual(self.git(self.repo, "rev-parse", "HEAD"), self.git(self.origin, "rev-parse", "HEAD"))
        self.assertEqual((self.repo / "_games.py").read_text(encoding="utf-8"), "# 配布元\n")
        self.assertEqual((self.repo / "追加.txt").read_text(encoding="utf-8"), "最新版")
        self.assertEqual(kept.read_text(encoding="utf-8"), "手元")
        saved, = self.base.glob("AiDiy-games-local-*/追加.txt")
        self.assertEqual(saved.read_text(encoding="utf-8"), "元のファイル")

    def test_個別指定と準備失敗時の見送り(self):
        self.run_batch(self.home, "y\ny\nn\nn\n")
        self.run_batch(self.repo, "y\nn\ny\ny\nn\nn\nn\nn\nn\n")
        calls = self.repo / "calls.log"
        self.assertEqual(calls.read_text(encoding="utf-8").strip(), "_setup.py --target 鈴鹿ラリー")
        (self.repo / "_setup.py").write_text("raise SystemExit(1)\n", encoding="utf-8")
        log = self.run_batch(self.repo, "y\nn\na\na\n", 1)
        self.assertIn("ビルドを見送ります", log)
        self.assertNotIn("_build.py", calls.read_text(encoding="utf-8"))

    def test_別ブランチと別リポジトリを変更しない(self):
        self.run_batch(self.home, "y\ny\nn\nn\n")
        self.git(self.repo, "checkout", "-b", "local")
        self.assertIn("main ブランチ以外", self.run_batch(self.repo, "\n\n\n\n", 1))
        self.git(self.repo, "checkout", "main")
        self.git(self.repo, "remote", "set-url", "origin", self.base.as_uri())
        self.assertIn("origin が", self.run_batch(self.repo, "\n\n\n\n", 1))
        self.assertFalse((self.repo / "calls.log").exists())
