# 鈴鹿ラリー

Astra 63号車で鈴鹿の森を駆け抜ける、Windows x64 向けのオフライン・ラリーゲームです。立体交差と西シケインを含む 5.821 km のコースに、12か所のジャンプがあります。

![森のダートコースを走る赤い63号車](./docs/screens/preview.png)

[操作説明書](./docs/manual.txt)　·　[開発ガイド](./docs/development.md)　·　[素材と同梱ソフトウェア](./NOTICE.md)

## 起動する

**配布版で遊ぶ場合**　単体 EXE は `鈴鹿ラリー.exe` を開きます。ZIP 版はすべて展開し、中の同名の EXE を開きます。Windows x64 と WebGL 2 対応の描画環境が必要です。単体 EXE は .NET Framework 4.8 を使って一時フォルダーに展開されます。

**ソースから遊ぶ場合**　この作品のフォルダーだけで起動できます。Python 3、Node.js x64 22.12 以降、npm を用意し、`鈴鹿ラリー` フォルダーで PowerShell を開きます。初回は依存パッケージと Electron を取得します。

```powershell
python _setup.py
npm.cmd start
```

## 最初のジャンプまで

1. 初回はタイトルで **Enter** を2回押します。クイックレースはカーブの手前で自動的に減速します。
2. **W** または **↑** で加速し、**A・D** または **←・→** で進路を合わせます。約208 m 先の黄色い JUMP 標識が最初の目印です。
3. 空中では進路を変えられません。着地してタイヤが落ち着いたら、次のカーブへ。旋回中に **Space** を短く押すと後輪が滑ります。

タイトルで **D** を押すとデモ走行、走行中の **V** で車内視点に切り替わります。フリー走行では **Q** で約6秒戻せるので、同じジャンプに繰り返し挑戦できます。

[12か所のジャンプ練習ガイド](./docs/jumps.md)　·　[走行画面](./docs/art/gravel.png)　·　[ジャンプ](./docs/art/jump.png)　·　[着地](./docs/art/landing.png)　·　[夕暮れ](./docs/art/sunset.png)

## 車内から見る、聴く

ステアリングの奥に速度、ギア、回転数が表示されます。ルームミラーには後続車が映ります。「設定」→「サウンド」→「走行音を試聴」で **V** を押すと、車外と車内の音を聴き比べられます。

メニューでは「Asahi」、発進の合図からはギターとベースが弾む「Gravel Comet」が流れます。「設定」→「サウンド」→「BGM」を0％にすると、走行音と効果音だけで遊べます。

[車内視点](./docs/art/cockpit-pack.png)　·　[サウンド設定](./docs/art/sound.png)　·　[車外と車内の比較（WAV）](./docs/art/drive.wav)　·　[16台の走行音（WAV）](./docs/art/race.wav)　·　[音と車内視点の仕組み](./docs/sound.md)

## 開発と配布

`python _start.py` は開発者ツールを開き、通常プレイと別の場所に設定と記録を保存します。`--no-devtools` で開発者ツールを閉じた状態で起動できます。単体テストは `npm.cmd test` で実行します。

`python _build.py --verify` で単体 EXE を作り、動作確認後に `bin/鈴鹿ラリー.exe` に配置します。ビルドには .NET Framework 4.8 の C# コンパイラも必要です。フォルダー版と ZIP の出力先は `dist/` です。

**片付ける前に** `python _cleanup.py --dry-run` で対象を確認してください。`python _cleanup.py` は作成した EXE、配布用のフォルダーと ZIP、`node_modules/`、`.check/` 内の開発用の記録も削除します。

## よく使うコマンド

| 目的 | コマンド |
| --- | --- |
| 単体テスト | `npm.cmd test` |
| 環境の確認 | `python _setup.py --check` |
| デモの起動 | `npm.cmd run demo` |
| タイトルや走行場面を `.check/` に保存 | `npm.cmd run verify -- --gallery` |
| 走行動画を再作成（FFmpeg が必要） | `node tools/check/film.mjs` |
| ゲームの操作テスト | `npm.cmd run verify` |
| 単体テストと操作確認 | `npm.cmd run check` |
| 単体 EXE の作成と動作確認 | `python _build.py --verify` |
| フォルダー版の作成 | `npm.cmd run build` |
| ZIP と SHA-256 の作成 | `npm.cmd run release` |
| 削除対象の確認 | `python _cleanup.py --dry-run` |

## ファイルの配置

ゲームの入口は [src/app.js](./src/app.js)、進行管理は [src/controller.js](./src/controller.js)、デスクトップ側の入口は [electron/main.cjs](./electron/main.cjs) です。`assets/` に実行時の素材、`test/` に単体テスト、`tools/` に開発用ツール、`docs/` に資料をまとめています。

## 変更箇所の探し方

- 走行ルールは `src/sim/race.js`、コース形状は `src/sim/track.js`、描画は `src/render/world.js` にあります。音は主に `src/audio/` で合成します。
- `npm.cmd run roadtest -- --seconds=600` で画面を表示して10分間走行します。時間指定を省略すると3時間です。Esc で終了できます。テスト専用の記録と画像を `.check/` に保存します。
- アイコンを変更するときは [原画](./docs/art/icon.png) を差し替え、`npm.cmd run icon` を実行します。[デザインメモ](./docs/art/icon-design.txt) も参照してください。
- 保存キーは `rally.` で始まります。ゲーム名、アプリ ID、保存先を「鈴鹿ライダー」から分けています。
- 車両は `src/render/car.js`、車内は `cockpit.js`、`steering.js`、`instruments.js`、`mirror.js`、林道は `earth.js`、`course.js`、`forest.js` で調整できます。土煙と飛散物は `spray.js` にあります。
- 車の接地・跳躍は `src/sim/race.js` の `suspension`、タイヤの接地面と車体の傾きは `src/render/stance.js`、地形の指定は `src/sim/track.js` の `jumps` にあります。
