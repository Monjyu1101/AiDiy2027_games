# 鈴鹿ライダー

桜のコーナーを抜け、前のバイクの後ろで加速し、直線で一気に追い越す。鈴鹿の二輪フルコースを参考にした Windows x64 向けのオフライン・バイクレースです。

![サーキットを駆ける赤いバイクとライバルたち](./docs/screens/preview.png)

[操作説明書](./docs/manual.txt)　·　[開発ガイド](./docs/development.md)　·　[素材と同梱ソフトウェア](./NOTICE.md)

## 起動する

**配布版で遊ぶ場合**　単体 EXE は `鈴鹿ライダー.exe` を開きます。ZIP 版はすべて展開し、中の同名の EXE を開きます。Windows x64 と WebGL 2 対応の描画環境が必要です。単体 EXE は .NET Framework 4.8 を使って一時フォルダーに展開されます。

**ソースから遊ぶ場合**　この作品のフォルダーだけで起動できます。Python 3、Node.js x64 22.12 以降、npm を用意し、`鈴鹿ライダー` フォルダーで PowerShell を開きます。初回は依存パッケージと Electron を取得します。

```powershell
python _setup.py
npm.cmd start
```

## 最初の1周

1. 初回はタイトルで **Enter** を2回押してクイックレースへ。まずは「8台・ルーキー」で挑戦してみてください。
2. **W** または **↑** で加速し、**A・D** または **←・→** で車体を倒します。初期設定ではコーナーの手前で自動的に減速します。
3. 前のバイクの後ろにつくと、空気抵抗が減って PUSH ゲージがたまります。満タンになったら直線で横に出て、加速しながら **E** を押します。最大2.4秒間のプッシュが追い抜きのチャンスです。

**V** でチェイス・ライダー・ワイドの3視点を切り替え、**Shift** 長押しで後方を確認できます。タイトルの **D** でデモ走行、**G** でガレージを開きます。

「Redline Bloom」は192 BPMのスピードメタル。タイトルからギターが激しく刻み、発進の合図でツーバスとリードギターが前に出ます。「設定」→「サウンド」→「BGM」で、走行音とは別に音量を調整できます。

## 走りを磨く

- フリーライドでは **Q** で約6秒戻し、苦手なコーナーに何度でも挑戦できます。
- タイムアタックではラップタイムを、ゲートチャレンジでは通過するラインを意識して走ってみてください。
- ブレーキを自分で操作するには「旋回アシスト」か「スポーツ」を選びます。路面の矢印が赤に変わる前に **S**、**↓** または **Space** で減速し、出口で車体を起こして加速します。

## 開発と配布

`python _start.py` は開発者ツールを開き、通常プレイと別の場所に設定と記録を保存します。`--no-devtools` で開発者ツールを閉じた状態で起動できます。単体テストは `npm.cmd test` で実行します。

`python _build.py --verify` で単体 EXE を作り、動作確認後に `bin/鈴鹿ライダー.exe` に配置します。ビルドには .NET Framework 4.8 の C# コンパイラも必要です。フォルダー版と ZIP の出力先は `dist/` です。

**片付ける前に** `python _cleanup.py --dry-run` で対象を確認してください。`python _cleanup.py` は作成した EXE、配布用のフォルダーと ZIP、`node_modules/`、`.check/` 内の開発用の記録も削除します。

## よく使うコマンド

| 目的 | コマンド |
| --- | --- |
| 単体テスト | `npm.cmd test` |
| 環境の確認 | `python _setup.py --check` |
| デモの起動 | `npm.cmd run demo` |
| ゲームの操作テスト | `npm.cmd run verify` |
| ゲーム画面を表示して操作と音声を検査 | `npm.cmd run verify -- --visible` |
| 画面を表示して走行音の出力を1分間測定 | `npm.cmd run roadtest -- --seconds=60 --audio` |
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
- この作品は保存キーに `ab.` を使い、旧版の `APEX BLOOM` プロフィールを引き継ぎます。新作へコピーした場合は `electron/main.cjs` の旧版移行処理と `src/controller.js` の保存キーを見直してください。
