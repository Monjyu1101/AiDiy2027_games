@echo off
rem = r"""
setlocal EnableExtensions DisableDelayedExpansion
set "RUN_PY=py -3"
py -3 -I -B -c "import sys" >nul 2>&1
if errorlevel 1 set "RUN_PY=python"
%RUN_PY% -I -B -c "import sys" >nul 2>&1
if errorlevel 1 (
    echo [NG] Python 3 is required. https://www.python.org/downloads/windows/
    exit /b 2
)
rem CMD reads the entire line before Git can replace this launcher.
set "ERRORLEVEL="
%RUN_PY% -I -B -X utf8 -u -x "%~f0" & call exit /b %%errorlevel%%
rem """

# Python -x で先頭行を読み飛ばす。単独でダウンロードした場合もこの1本で動く。
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile

REPO = "Monjyu1101/AiDiy2027_games"
URL = f"https://github.com/{REPO}.git"
TITLES = ("鈴鹿ラリー", "鈴鹿ライダー", "ドッグファイター", "ピンボーラー", "アンダーファンタジー")
SCRIPTS = ("_games.py", "_setup.py", "_build.py")


def message(text, color=92, stream=sys.stdout):
    if stream.isatty() and "NO_COLOR" not in os.environ:
        text = f"\033[{color}m{text}\033[0m"
    print(text, file=stream, flush=True)


def header(text):
    message("\n" + "=" * 60 + "\n" + text + "\n" + "=" * 60 + "\n", 97)


def ask(question, choices="yn", default="y"):
    prompt = "y/n/[a]auto" if default == "a" else "[Y]/n"
    while True:
        answer = input(f"{question} {prompt} ? ").strip().lower() or default
        if answer in tuple(choices):
            return answer
        message("[INFO] 表示されている選択肢を入力してください。")


def select(operation):
    reply = ask(f"{operation}しますか？", "yna", "a")
    if reply == "a":
        return ("all",)
    if reply == "n":
        return ()
    return tuple(title for title in TITLES if ask(title) == "y")


def project(path):
    return all((path / name).is_file() and (path / name).resolve() == path / name for name in SCRIPTS)


def destination():
    launcher = Path(__file__).resolve().parent
    for path in (launcher, Path.cwd().resolve()):
        if project(path) or (path == launcher and (path / ".git").exists()):
            return path
    return Path.home() / "AiDiy2027_games"


def git(root, *args, capture=False):
    command = ["git", "-c", "core.longpaths=true", "-c", "submodule.recurse=false", *args]
    result = subprocess.run(command, cwd=root, check=True, stdout=subprocess.PIPE if capture else None)
    if capture:
        return result.stdout.decode("utf-8").rstrip("\r\n")


def protect_untracked(root, revision):
    """更新対象と同名の未追跡ファイルだけを退避する。無関係なファイルは走査しない。"""
    tracked = set(git(root, "ls-files", "-z", capture=True).split("\0"))
    incoming = git(root, "ls-tree", "-r", "-z", revision, capture=True)
    backup = None
    seen = set()
    for entry in incoming.rstrip("\0").split("\0"):
        metadata, name = entry.split("\t", 1)
        parts = name.split("/")
        if (not metadata.startswith("100") or "\\" in name or ":" in name
                or any(p.rstrip(" .").casefold() in ("", ".git", ".aidiy_backup") for p in parts)):
            raise ValueError("更新先に通常のファイル以外の項目があります。")
        path = root
        for part in parts:
            path = path / part
            if path in seen or not os.path.lexists(path):
                break
            data = path.lstat()
            if stat.S_ISLNK(data.st_mode) or getattr(data, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
                raise ValueError(f"更新先のリンクを確認してください。{path}")
            if stat.S_ISDIR(data.st_mode) and path != root / name:
                continue
            if not stat.S_ISREG(data.st_mode):
                raise ValueError(f"更新先に同名のフォルダーがあります。{path}")
            relative = path.relative_to(root)
            if relative.as_posix() not in tracked:
                if backup is None:
                    backup = Path(tempfile.mkdtemp(prefix="AiDiy-games-local-"))
                    message(f"[WARN] 同名の未追跡ファイルの退避先: {backup}", 93)
                target = backup / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(path, target)
            seen.add(path)
            break


def update(root):
    if any(key in os.environ for key in ("GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR",
                                         "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY")):
        raise ValueError("Git の作業場所を変更する環境設定を解除してください。")
    if not os.path.lexists(root):
        header("Games リポジトリの新規取得")
        stage = Path(tempfile.mkdtemp(prefix=".AiDiy2027_games-", dir=root.parent))
        message(f"[INFO] 取得先: {stage}")
        git(root.parent, "clone", "--config", "core.longpaths=true", "--branch", "main",
            "--single-branch", URL, str(stage))
        if not project(stage) or stage.resolve().parent != root.parent or os.path.lexists(root):
            raise ValueError(f"取得内容と配置先を確認してください。{stage}")
        stage.rename(root)
        return
    if (root.resolve() != root or not (root / ".git").exists()
            or git(root, "rev-parse", "--show-prefix", capture=True)):
        raise ValueError("Git 管理下の Games フォルダーが必要です。ZIP 版では最新版の取得に n を選んでください。")
    origin = git(root, "remote", "get-url", "--all", "origin", capture=True)
    origin = re.sub(r"^(?:git@github\.com:|ssh://git@github\.com/)", "https://github.com/", origin, flags=re.I)
    if re.sub(r"\.git$", "", origin.lower().rstrip("/")) != re.sub(r"\.git$", "", URL.lower()):
        raise ValueError(f"origin が {REPO} ではありません。")
    if git(root, "branch", "--show-current", capture=True) != "main":
        raise ValueError("main ブランチ以外は更新しません。")
    metadata = Path(git(root, "rev-parse", "--absolute-git-dir", capture=True))
    if any((metadata / name).exists() for name in ("MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD",
                                                  "rebase-merge", "rebase-apply", "sequencer")):
        raise ValueError("進行中の Git 操作を完了してから再実行してください。")
    header("Games リポジトリの更新")
    head = git(root, "rev-parse", "HEAD", capture=True)
    git(root, "fetch", "--no-tags", "origin", "+refs/heads/main:refs/remotes/origin/main")
    revision = git(root, "rev-parse", "--verify", "refs/remotes/origin/main^{commit}", capture=True)
    if not set(SCRIPTS).issubset(git(root, "ls-tree", "--name-only", revision, capture=True).splitlines()):
        raise ValueError("取得した main に Games の実行スクリプトがありません。")
    protect_untracked(root, revision)
    if (git(root, "rev-parse", "HEAD", capture=True) != head
            or git(root, "branch", "--show-current", capture=True) != "main"):
        raise ValueError("確認中に Git の作業状態が変わりました。")
    git(root, "reset", "--hard", revision)


def execute(root, script, targets):
    failed = False
    for title in targets:
        args = ["--auto"] if title == "all" else ["--target", title]
        result = subprocess.run([sys.executable, "-B", "-X", "utf8", "-u", script, *args], cwd=root)
        failed |= result.returncode != 0
    return not failed


def main():
    root = destination()
    header("Games 自動実行")
    message(f"[INFO] 作業ディレクトリ: {root}")
    message("[WARN] 最新版を取得すると main の追跡ファイルの変更と未送信のコミットを破棄します。", 93)
    if ask("Games の自動実行を開始しますか？") == "n":
        return 0
    sync = ask("GitHub から最新版を取得しますか？") == "y"
    message("[INFO] a は全作品、y は作品ごとの選択、n はその処理を省略します。")
    setup = select("セットアップ")
    message("[INFO] ビルドに必要な依存関係が不足している場合は、作品ごとに準備します。")
    build = select("ビルド")
    if not sync and not setup and not build:
        message("[INFO] 対象が選択されていないため、何も実行しません。")
        return 0
    if sync:
        update(root)
        message("[OK] Games を最新版に更新しました。", 94)
    if not project(root):
        raise ValueError("Games の実行スクリプトがありません。最新版を取得してください。")
    if not execute(root, "_setup.py", setup):
        if build:
            message("[WARN] セットアップに失敗したため、ビルドを見送ります。", 93)
        return 1
    if not execute(root, "_build.py", build):
        return 1
    message("[OK] Games 自動実行が完了しました。", 94)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (EOFError, KeyboardInterrupt):
        message("\n[WARN] 自動実行を中止しました。", 93)
        raise SystemExit(130)
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        message(f"[NG] Games 自動実行に失敗しました: {exc}", 91, sys.stderr)
        raise SystemExit(1)
