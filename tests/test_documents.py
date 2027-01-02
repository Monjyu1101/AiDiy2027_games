"""公開用の文書と素材を、ゲームを起動せずに検査する。"""
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
from posixpath import normpath
import re
import shutil
import struct
import subprocess
import unittest
from urllib.parse import unquote, urlsplit

from _games import ルート, 作品名


ブラウザー版 = ("X鈴鹿ラリー", "X鈴鹿ライダー", "Xドッグファイター")
独立フォルダー = (*作品名.values(), *ブラウザー版, "X自己紹介", "ゲーム風景")
Gitあり = (ルート / ".git").exists() and bool(shutil.which("git"))


def git(*args, 入力=None):
    return subprocess.check_output(["git", *args], cwd=ルート, input=入力).decode("utf-8")


class ページ(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids = set()
        self.links = []
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if "id" in attributes:
            self.ids.add(attributes["id"])
        for key in ("src", "href", "poster"):
            if attributes.get(key):
                self.links.append(attributes[key])


class 公開文書(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # GitHub の ZIP から展開した場合も文書と素材の検査を実行できる。
        cls.候補 = None
        if Gitあり:
            cls.候補 = set(git("ls-files", "-z", "--cached", "--others", "--exclude-standard").split("\0"))
            cls.候補.discard("")

    def ファイル確認(self, path):
        self.assertTrue((ルート / path).is_file(), f"ファイルがありません。{path}")
        if self.候補 is not None:
            self.assertIn(path, self.候補, f"Git の公開候補に含まれていません。{path}")

    def リンク確認(self, source, link):
        url = urlsplit(link)
        if url.scheme in ("https", "http", "mailto", "data"):
            return
        self.assertFalse(url.scheme or url.netloc or url.path.startswith("/") or "\\" in url.path, link)
        if not url.path:
            return
        path = normpath((source.parent / unquote(url.path)).as_posix())
        self.assertFalse(path.startswith("../") or path == "..", link)
        if source.parts[0] in 独立フォルダー:
            self.assertEqual(source.parts[0], PurePosixPath(path).parts[0], link)
        self.ファイル確認(path)

    def test_作品ごとの入口と開発ファイル(self):
        for name in 独立フォルダー:
            with self.subTest(name=name):
                self.ファイル確認(name + "/README.md")
                self.ファイル確認(name + "/index.html")
                if name != "ゲーム風景":
                    self.ファイル確認(name + "/NOTICE.md")
                if name in 作品名.values() or name in ブラウザー版:
                    for file in ("package.json", "package-lock.json"):
                        self.ファイル確認(name + "/" + file)
        app_ids = []
        for key, name in 作品名.items():
            with self.subTest(name=name):
                for file in ("_setup.py", "_start.py", "_build.py", "_cleanup.py", "_reuse.py", "_electron.py", "LICENSE",
                             "docs/manual.txt", "docs/development.md", "docs/screens/preview.png",
                             "test/layout.test.js", "tools/build/portable.cs"):
                    self.ファイル確認(name + "/" + file)
                package = json.loads((ルート / name / "package.json").read_text(encoding="utf-8-sig"))
                self.assertEqual((key, name), (package["name"], package["productName"]))
                app_ids.append(package["game"]["appId"])
        self.assertEqual(len(set(app_ids)), len(作品名))

    def test_Markdownの相対リンクと画像(self):
        if self.候補 is None:
            files = list(ルート.glob("*.md"))
            for name in (*独立フォルダー, "_AIDIY"):
                for folder in ("", "docs", "knowledge"):
                    files.extend((ルート / name / folder).glob("*.md"))
        else:
            files = [ルート / p for p in sorted(self.候補) if p.endswith(".md")]
        for path in files:
            source = PurePosixPath(path.relative_to(ルート).as_posix())
            text = path.read_text(encoding="utf-8-sig")
            # README の相対リンク、画像、外側にリンクがある画像をそれぞれ確認。
            for link in re.findall(r"\]\(([^)\s]+)\)", text):
                with self.subTest(source=str(source), link=link):
                    self.リンク確認(source, link)

    def test_作品の説明にあるnpmコマンド(self):
        for name in (*作品名.values(), *ブラウザー版):
            folder = ルート / name
            scripts = json.loads((folder / "package.json").read_text(encoding="utf-8-sig"))["scripts"]
            for path in [folder / "README.md", *(folder / "docs").glob("*.md")]:
                for command in set(re.findall(r"\bnpm(?:\.cmd)? run ([\w:-]+)", path.read_text(encoding="utf-8"))):
                    with self.subTest(file=str(path.relative_to(ルート)), command=command):
                        self.assertIn(command, scripts)

    def test_アイコンの名称と出典(self):
        folder = ルート / "X自己紹介"
        source = (folder / "icons.js").read_text(encoding="utf-8")
        reference = (folder / "アイコン画像URL.md").read_text(encoding="utf-8")
        entries = re.findall(
            r"name:\s*'([^']+)',\s*iconUrl:\s*'([^']+)',\s*linkUrl:\s*'([^']+)'", source
        )
        rows = re.findall(r"^\| \[([^\]]+)\]\(([^)]+)\) \| \[[^\]]+\]\(([^)]+)\) \|", reference, re.M)
        self.assertGreater(len(entries), 0)
        self.assertEqual(len(entries), source.count("iconUrl:"))
        self.assertCountEqual(rows, [(name, link, image) for name, image, link in entries])
        self.assertIn(f" {len(entries)} 件", reference)

    def test_HTMLの参照とページ内リンク(self):
        files = ["ゲーム風景.html", "アンダーファンタジー/docs/guide.html"]
        files.extend(name + "/index.html" for name in 独立フォルダー)
        for file in files:
            page = ページ((ルート / file).read_text(encoding="utf-8-sig"))
            for link in page.links:
                if link.startswith("data:"):
                    continue
                with self.subTest(file=file, link=link):
                    if link.startswith("#") and len(link) > 1:
                        self.assertIn(unquote(link[1:]), page.ids)
                    self.リンク確認(PurePosixPath(file), link)

    def test_ギャラリーの一覧と原寸画像(self):
        folder = ルート / "ゲーム風景"
        html = (folder / "index.html").read_text(encoding="utf-8")
        catalog, _ = json.JSONDecoder().raw_decode(html.split("const catalog=", 1)[1])
        readme = (folder / "README.md").read_text(encoding="utf-8")
        self.assertCountEqual([group[0]["name"] for group in catalog], 作品名.values())
        for group in catalog:
            self.assertEqual(len({item["file"] for item in group}), 6)
            for item in group:
                name = item["name"] + "/" + item["file"]
                with self.subTest(name=name):
                    self.ファイル確認("ゲーム風景/" + name)
                    self.assertIn("](./" + name + ")", readme)
                    with (folder / name).open("rb") as image:
                        header = image.read(24)
                    self.assertEqual(header[:8], b"\x89PNG\r\n\x1a\n")
                    self.assertEqual(struct.unpack(">II", header[16:]), (3840, 2160))

    @unittest.skipUnless(Gitあり, "Git の作業ツリーでのみ実行")
    def test_生成物と端末設定を公開しない(self):
        paths = ["bin/example.txt", "bin/sample.exe", "_config/AiDiy_key.json", "_codex_cli.bat",
                 "X自己紹介/vrm/VRM_female.vrm", "X自己紹介/vrm/VRM_male.vrm"]
        for name in 作品名.values():
            paths += [name + "/" + p for p in ("bin/notes.txt", "bin/" + name + ".exe",
                                                "dist/test.zip", "node_modules/a.js", ".check/run.log")]
        data = ("\0".join(paths) + "\0").encode("utf-8")
        ignored = git("check-ignore", "-z", "--stdin", "--no-index", 入力=data).split("\0")
        self.assertCountEqual(paths, [p for p in ignored if p])
        for path in self.候補:
            parts = PurePosixPath(path).parts
            self.assertFalse(set(parts) & {"bin", "dist", ".check", "node_modules", "__pycache__"}, path)
            self.assertFalse(path.lower().endswith((".exe", ".pyc")), path)
        self.ファイル確認("X自己紹介/vrm/VRM_AiDiy.vrm")


if __name__ == "__main__":
    unittest.main()
