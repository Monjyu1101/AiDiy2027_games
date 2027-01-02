"""この作品の入力と生成物を照合し、成功した処理だけを再利用する。"""
from hashlib import sha256
import json
import os
from pathlib import Path
import stat
from tempfile import NamedTemporaryFile


def digest(path):
    result = sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            result.update(chunk)
    return result.hexdigest()


def fingerprint(root, sources, *, inventory=False):
    """入力は名前と内容、導入済みパッケージは名前・サイズ・更新日時を調べる。"""
    result = sha256()

    def visit(path, data):
        if (stat.S_ISLNK(data.st_mode)
                or getattr(data, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT):
            raise ValueError(f'リンク先は変更判定に使用できません。{path}')
        if stat.S_ISDIR(data.st_mode):
            with os.scandir(path) as entries:
                for entry in sorted(entries, key=lambda e: e.name):
                    if entry.name.casefold() in ('.aidiy_backup', '__pycache__', '.gitkeep'):
                        continue
                    if inventory and Path(entry.path) == root / '.aidiy-setup.json':
                        continue
                    visit(Path(entry.path), entry.stat(follow_symlinks=False))
        elif stat.S_ISREG(data.st_mode):
            value = f'{data.st_size}:{data.st_mtime_ns}' if inventory else digest(path)
            result.update(path.relative_to(root).as_posix().encode('utf-8') + b'\0' + value.encode() + b'\0')
        else:
            raise ValueError(f'通常のファイルを指定してください。{path}')

    for name in sources:
        path = root / name
        if '..' in Path(name).parts or Path(name).is_absolute() or path.parent.resolve() != path.parent:
            raise ValueError(f'入力ファイルの場所を確認してください。{path}')
        visit(path, path.lstat())
    return result.hexdigest()


def matches(record, inputs, output):
    try:
        saved = json.loads(record.read_text(encoding='utf-8'))
        return (isinstance(saved, dict) and saved.get('inputs') == inputs
                and saved.get('output') == output())
    except (OSError, ValueError, TypeError):
        return False


def save(record, inputs, output):
    """書き込み途中の記録は再利用しない。"""
    temporary = None
    try:
        with NamedTemporaryFile('w', encoding='utf-8', dir=record.parent, delete=False) as stream:
            temporary = Path(stream.name)
            json.dump({'inputs': inputs, 'output': output}, stream)
        temporary.replace(record)
    finally:
        if temporary:
            temporary.unlink(missing_ok=True)
