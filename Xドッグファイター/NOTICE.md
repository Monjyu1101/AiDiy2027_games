# Xドッグファイターの素材とライセンス

## ゲームの素材

Windows 版「ドッグファイター」から、空戦処理、描画、機体、標高データ、地表・法線画像、空と雲、海面、レーダー地図、タイトル画像、アイコン、戦闘曲、効果音を移植しました。戦闘の効果音は Windows 版 v1.1.0 と同じものです。タイトルの背景画、空、雲、岩肌、森には画像生成による素材を含みます。

`index.html`、`game.js`、`style.css` の冒頭に著作権表示と AiDiy 公開利用ライセンス v1.1 の記載があります。全文は [LICENSE](./LICENSE) を参照してください。

「Break of Light」（`assets/breaklight.ogg`）は Windows 版「ドッグファイター」用に OpenAI の Sound で生成し、ループ位置と音量を調整したオリジナル曲です。直接起動用の素材にも同じ音源を収録しています。

## Three.js

[Three.js](https://threejs.org/) 0.185.1 を MIT License で同梱しています。`vendor/three.module.js` と `vendor/three.core.js` は npm パッケージの圧縮版で、相互参照を配布ファイル名に合わせています。直接起動用の `offline/flight.js` にも同じライブラリを含みます。

配布時はこの文書と [AiDiy の利用条件](./LICENSE)、[Three.js の著作権表示とライセンス](./vendor/LICENSE) を同梱してください。
