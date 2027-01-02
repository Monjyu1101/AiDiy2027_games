# 鈴鹿ラリー の素材と同梱ソフトウェア

鈴鹿サーキットの二輪フルコースを参考にした「鈴鹿ライダー」のコース配置を引き継ぎ、架空の森林ダートを設けた非公式作品です。車両、起伏、演出は本作向けに制作しています。コースの参考資料と画像素材の説明はソースの `docs/manual.txt`（配布版の「はじめに.txt」）に記載しています。

エンジン、走行音、効果音はゲーム内で合成します。メニュー曲（`assets/audio/asahi.ogg`）は本作の制作スクリプト `tools/assets/music.mjs` で作成しました。

「Gravel Comet」（`assets/audio/gravel.ogg`）は本作用に OpenAI の Sound で生成し、ループ位置と音量を調整したオリジナル曲です。

## 開発用スクリプト

`_setup.py`、`_start.py`、`_cleanup.py` は、各ファイル冒頭に著作権表示と AiDiy 公開利用ライセンス v1.1 の記載があります。全文はソースの作品フォルダーにある `LICENSE` を参照してください。この3本は配布用のゲームには含まれません。

## ゲームに同梱するソフトウェア

次のパスは、フォルダー版の EXE と同じ場所を基準にしています。単体 EXE も、起動時に展開されるゲーム一式に同じ文書を収録します。

| ソフトウェア | 著作権表示・ライセンス |
| --- | --- |
| Electron（同梱版は `version` を参照） | `LICENSE` |
| Chromium および関連ソフトウェア | `LICENSES.chromium.html` |
| Three.js 0.185.1（MIT License） | `resources/app/node_modules/three/LICENSE` |
