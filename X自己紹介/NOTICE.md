# 紹介ページの利用条件と素材

## AiDiy

`index.html`、`index.js`、`showcase.css`、`icons.js`、`generate_images.py` の著作権表示を保持しています。AiDiy 公開利用ライセンス v1.1 の全文は [LICENSE](./LICENSE) を参照してください。

## アバターとモーション

[ページ](./index.html) で使用するモデルは `vrm/VRM_AiDiy.vrm` です。ファイル内の VRM 1.0 メタデータには、モデル名 `AiDiy_Sample_M`、作者 `Monjyu1101` と記載されています。[VRM 1.0 のライセンス情報](https://vrm.dev/licenses/1.0/) とファイルに記録された条件を確認してください。

| メタデータの項目 | 収録値 |
| --- | --- |
| `avatarPermission` | `onlySeparatelyLicensedPerson` |
| `allowRedistribution` | `true` |
| `modification` | `allowModificationRedistribution` |
| `creditNotation` | `unnecessary` |

モデルの再配布と、アバターとしての使用には別々の設定があります。`vrma/` の5点は参考用のモーションです。現在のページではモデルの姿勢、呼吸、まばたきをコードで制御します。

## 外部のライブラリと図版

- 3D 表示には jsDelivr から読み込む Three.js 0.179.0 と @pixiv/three-vrm 3.4.2 を使用します。読み込み先は `index.html` の `importmap` にあります。
- 書体は Google Fonts の Orbitron と Noto Sans JP です。
- 企業名・製品名・ロゴはそれぞれの権利者に帰属します。出典、個別の帰属表示、ブランド指針は [アイコンと参照先](./アイコン画像URL.md) にまとめています。
- `icons/` 内の VS Code、Discord、Slack の SVG は参考用です。VS Code の配布元による [説明と権利表示](./icons/README-VSCode.txt) を保持しています。
