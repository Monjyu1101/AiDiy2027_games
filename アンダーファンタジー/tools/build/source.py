"""開発に必要なファイルと元の素材だけを収録し、各ファイルを照合する。"""
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

ROOT = Path(__file__).resolve().parents[2]
FILES = (
    '.editorconfig', '.gitattributes', '.gitignore',
    '_build.py', '_cleanup.py', '_setup.py', '_start.py', '_reuse.py', '_electron.py',
    'index.html', 'package.json', 'package-lock.json', 'README.md', 'NOTICE.md', 'LICENSE',
)
DIRECTORIES = ('assets', 'docs', 'electron', 'src', 'test', 'tools')
FORMATS = {'.css', '.js', '.cjs', '.mjs', '.cs', '.ps1', '.py', '.png', '.ico',
           '.svg', '.ogg', '.bin', '.txt', '.html', '.md'}
STORED = {'.ogg', '.png', '.ico'}


def sources():
    for leaf in FILES:
        yield ROOT / leaf
    for leaf in DIRECTORIES:
        for path in sorted((ROOT / leaf).rglob('*')):
            if not path.is_file() or '__pycache__' in path.parts:
                continue
            if path.name == '.gitkeep' or path.suffix.lower() in FORMATS:
                yield path


def main():
    name = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['productName']
    if not name or name in ('.', '..') or Path(name).name != name or ':' in name:
        raise ValueError('productName')
    for leaf in ('.check', 'dist'):
        d = ROOT / leaf
        d.mkdir(exist_ok=True)
        if d.resolve() != d:
            raise ValueError(d)
    with TemporaryDirectory(dir=ROOT / '.check', prefix='source-') as tmp:
        archive = Path(tmp) / (name + '-source.zip')
        paths = {name + '/' + p.relative_to(ROOT).as_posix(): p for p in sources()}
        with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=7) as z:
            for filename, original in paths.items():
                if original.resolve() != original:
                    raise ValueError(original)
                method = ZIP_STORED if original.suffix in STORED else ZIP_DEFLATED
                z.write(original, filename, compress_type=method)
        with ZipFile(archive, 'r') as z:
            if set(z.namelist()) != set(paths):
                raise ValueError('Source list')
            for filename, original in paths.items():
                if z.read(filename) != original.read_bytes():
                    raise ValueError(filename)
        with archive.open('rb') as f:
            h = sha256()
            for chunk in iter(lambda: f.read(262144), b''):
                h.update(chunk)
        digest = h.hexdigest() + '  ' + archive.name + '\n'
        checksum = archive.with_suffix('.zip.sha256')
        checksum.write_text(digest, encoding='utf-8')
        for file in (archive, checksum):
            target = ROOT / 'dist' / file.name
            if target.resolve() != target:
                raise ValueError(target)
            file.replace(target)
        print('Verified', len(paths), 'source files')
        print(digest.strip())


if __name__ == '__main__':
    main()
