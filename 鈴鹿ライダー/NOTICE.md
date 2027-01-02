# 鈴鹿ライダー の素材と同梱ソフトウェア

鈴鹿サーキットの二輪フルコースを参考にした非公式作品です。コースの参考資料と画像素材の説明はソースの `docs/manual.txt`（配布版の「はじめに.txt」）に記載しています。

「Redline Bloom」（`assets/audio/redline.ogg`）は本作用に OpenAI の Sound で生成し、ループ位置と音量を調整したオリジナル曲です。

## 開発用スクリプト

`_setup.py`、`_start.py`、`_cleanup.py` は、各ファイル冒頭に著作権表示と AiDiy 公開利用ライセンス v1.1 の記載があります。全文はソースの作品フォルダーにある `LICENSE` を参照してください。この3本は配布用のゲームには含まれません。

## ゲームに同梱するソフトウェア

次のパスは、フォルダー版の EXE と同じ場所を基準にしています。単体 EXE も、起動時に展開されるゲーム一式に同じ文書を収録します。

| ソフトウェア | 著作権表示・ライセンス |
| --- | --- |
| Electron（同梱版は `version` を参照） | `LICENSE` |
| Chromium および関連ソフトウェア | `LICENSES.chromium.html` |
| Three.js 0.185.1（MIT License） | `resources/app/node_modules/three/LICENSE` |
