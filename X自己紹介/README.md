# AiDiy の紹介ページ

[AiDiy 本体](https://github.com/monjyu1101/AiDiy2027) の日本語での開発、業務サンプル、AI 連携、アバターを紹介するページです。このフォルダーだけで閲覧できます。ゲームや AiDiy 本体のインストールは不要です。

## 手元で開く

このフォルダーで PowerShell を開き、Python 3 でプレビューを起動します。

```powershell
python preview.py
```

ブラウザーで [http://127.0.0.1:8000/](http://127.0.0.1:8000/) を開きます。終了するときは PowerShell で **Ctrl+C** を押します。ポートが使用中の場合は `python preview.py --port 8010` のように指定し、表示された URL を開いてください。

- [プレビュー用サーバー](./preview.py) はこの PC からの接続だけを受け付け、ページで使うファイルだけを配信します。設定ファイルや制作ツールは配信しません。
- フォント、3D 表示用のライブラリ、多くのアイコンは外部サイトから取得します。すべてを表示するにはインターネット接続と WebGL 2 対応のブラウザーが必要です。
- 掲載内容は AiDiy 本体の構成例です。ページ上では業務サーバーや AI サービスを起動しません。実際の機能や設定は本体のリポジトリを参照してください。

## 構成

| ファイル | 担当 |
| --- | --- |
| [index.html](./index.html) | 紹介本文、目次、3D アバター |
| [showcase.css](./showcase.css)、[index.js](./index.js) | レイアウト、スクロール、画面演出 |
| [icons.js](./icons.js)、[アイコン一覧](./アイコン画像URL.md) | 製品名、画像の参照先、リンク先 |
| `icons/muse.png`、`vrm/VRM_AiDiy.vrm` | ページが読み込むローカル素材 |
| `vrma/` | モーションの参考データ。現行のページは読み込みません。 |

静的な Web サーバーに載せる場合は、[preview.py](./preview.py) の `PUBLIC` にあるファイルを同じ階層で配置し、[利用条件と素材の出典](./NOTICE.md) を添えてください。

## 紹介映像用の画像を作り直す場合

[generate_images.py](./generate_images.py) はアバターと Hermes の紹介映像用に、画像をまとめて生成する任意の制作ツールです。ページの閲覧、プレビュー、ゲームの起動では実行しません。

実行すると外部 API に生成内容を送信し、既存の同名画像を上書きします。利用料金が発生する場合があります。実行前に、スクリプト内のモデル名、生成内容と出力先を確認してください。

1. 制作用の Python 環境で `python -m pip install openai` を実行します。
2. このフォルダー内の `_config/AiDiy_key.json` に、`openai_key_id` を UTF-8 の JSON で設定します。設定ファイルは Git や配布物に含めません。
3. `python generate_images.py` を実行します。出力先は `AiDiy紹介avatar/images/` と `AiDiy紹介hermes/images/` です。
