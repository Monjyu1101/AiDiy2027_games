"""紹介ページで使うファイルだけを、この端末でプレビューする。"""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
PUBLIC = (
    'index.html', 'index.js', 'showcase.css', 'icons.js',
    'icons/muse.png', 'vrm/VRM_AiDiy.vrm',
)


class PreviewHandler(SimpleHTTPRequestHandler):
    # 設定、制作ツール、未使用のモデルやディレクトリ一覧は配信しない。
    def send_head(self):
        path = urlsplit(self.path).path
        if path == '/':
            path = '/index.html'
        if path not in {'/' + name for name in PUBLIC}:
            self.send_error(404)
            return None
        candidate = ROOT / path[1:]
        if not candidate.is_file() or candidate.resolve() != candidate:
            self.send_error(404)
            return None
        self.path = path
        return super().send_head()

    def log_message(self, fmt, *args):
        # リクエストの URL やクエリ文字列を記録しない。
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8000, help='待ち受けポート（既定は 8000）')
    port = parser.parse_args().port
    handler = partial(PreviewHandler, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', port), handler) as server:
        print(f'http://127.0.0.1:{server.server_port}/ を開いてください。終了は Ctrl+C です。', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
