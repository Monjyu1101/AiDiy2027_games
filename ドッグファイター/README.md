# ドッグファイター

群島の上空で、戦闘機 Astra 63号機を操縦する Windows x64 向けのオフライン空戦ゲームです。機銃とミサイルを使い分け、補給門をくぐりながら次の編隊を迎え撃ちます。

![群島上空で敵機を追う Astra と照準表示](./docs/screens/preview.png)

[操作説明書](./docs/manual.txt)　·　[開発ガイド](./docs/development.md)　·　[素材と同梱ソフトウェア](./NOTICE.md)

## 起動する

**配布版で遊ぶ場合**　単体 EXE は `ドッグファイター.exe` を開きます。ZIP 版はすべて展開し、中の同名の EXE を開きます。Windows x64 と WebGL 2 対応の描画環境が必要です。単体 EXE は .NET Framework 4.8 を使って一時フォルダーに展開されます。

**ソースから遊ぶ場合**　この作品のフォルダーだけで起動できます。Python 3、Node.js x64 22.12 以降、npm を用意し、`ドッグファイター` フォルダーで PowerShell を開きます。初回は依存パッケージと Electron を取得します。

```powershell
python _setup.py
npm.cmd start
```

## 最初の出撃

1. 初回はタイトルで **Enter** を2回押して出撃します。操縦だけを試したいときは「飛行訓練」を選びます。
2. **R** を押し続けて敵機を追尾します。**LOCK** が出たら **F** でミサイルを1発発射。次の1発は **F** を押し直します。目標の切り替えは **T** または **Tab** です。
3. 敵機が近ければ、小さな丸に照準を合わせて **Space** 長押しで機銃を撃ちます。**L** を押し続けると水平に戻せます。

最初の補給門は出撃地点の正面です。初速のまま約9秒直進し、緑の輪をくぐってみてください。耐久が最大25回復し、ミサイルは8発まで補充され、機銃も冷えます。補給した門は30秒後に再び使えます。

## 敵の方向を音でつかむ

「設定」→「サウンド」→「効果音を試す」で、自機と敵機の射撃、弾がかすめる音、命中、被弾、ミサイルを約9秒で聴き比べられます。試聴中は音の種類と方向も表示されます。低音や大きな音を抑えるには、音響モードを「夜間」にします。

「フリーバトル」で「エース対決」を選ぶと、弦と金管を重ねた「Break of Light」が流れます。キャンペーンの「暁の決戦」と、連続迎撃で最初の隊長機が現れた後もこの曲です。「設定」→「サウンド」→「音楽」で曲の音量を調整できます。

[画像素材](./docs/images.md)　·　[操縦と配布形式の設計資料](./docs/research.md)

## 開発と配布

`python _start.py` は開発者ツールを開き、通常プレイと別の場所に設定と記録を保存します。`--no-devtools` で開発者ツールを閉じた状態で起動できます。単体テストは `npm.cmd test` で実行します。

`python _build.py --verify` で単体 EXE を作り、動作確認後に `bin/ドッグファイター.exe` に配置します。ビルドには .NET Framework 4.8 の C# コンパイラも必要です。フォルダー版と ZIP の出力先は `dist/` です。

**片付ける前に** `python _cleanup.py --dry-run` で対象を確認してください。`python _cleanup.py` は作成した EXE、配布用のフォルダーと ZIP、`node_modules/`、`.check/` 内の開発用の記録も削除します。

## よく使うコマンド

| 目的 | コマンド |
| --- | --- |
| 単体テスト | `npm.cmd test` |
| 環境の確認 | `python _setup.py --check` |
| デモの起動 | `npm.cmd run demo` |
| ゲームの操作テスト | `npm.cmd run verify` |
| 実画面で空戦を録音 | `npm.cmd run sound` |
| 効果音の生成漏れを検出 | `node tools/assets/foley.mjs --check` |
| 戦闘音の比較用 WAV と試聴画面の確認 | `npm.cmd run sound -- --combat` |
| 消音・左右・ピークの検証 | `npm.cmd run sound -- --levels` |
| 単体テストと操作確認 | `npm.cmd run check` |
| 単体 EXE の作成と動作確認 | `python _build.py --verify` |
| 補給門の通過・再使用と画面表示の確認 | `./bin/ドッグファイター.exe --verify --visible --systems --supply` |
| フォルダー版の作成 | `npm.cmd run build` |
| ZIP と SHA-256 の作成 | `npm.cmd run release` |
| 削除対象の確認 | `python _cleanup.py --dry-run` |

## ファイルの配置

ゲームの入口は [src/app.js](./src/app.js)、進行管理は [src/controller.js](./src/controller.js)、デスクトップ側の入口は [electron/main.cjs](./electron/main.cjs) です。`assets/` に実行時の素材、`test/` に単体テスト、`tools/` に開発用ツール、`docs/` に資料をまとめています。

## 変更箇所の探し方

- 空戦ルールは `src/sim/battle.js`、飛行モデルは `src/sim/flight.js`、3D 描画は `src/render/skyfield.js` にあります。`assets/audio/foley.bin` は実行時に必要な効果音素材です。
- 戦闘音の生成処理は `tools/assets/combat.mjs` にあります。音を変更したら `node tools/assets/foley.mjs` で素材を再生成し、テスト後に配布版をビルドします。
- `npm.cmd run check` は単体テストに続けて `--verify --systems` を実行します。画面撮影を省く短い確認には `python _start.py --verify --systems --quick` を使えます。
- `npm.cmd run sizes` で表示サイズ、`npm.cmd run bench` で描画性能を確認できます。
- アイコンは `tools/assets/icon.mjs` の図案から `npm.cmd run icon` で生成します。[画像素材](./docs/images.md) と [設計資料](./docs/research.md) は `docs/` にあります。
- 新作へコピーした場合は `src/profile.js` の保存キー `hayate.1.` と `electron/main.cjs` のスクリーンショット保存先を見直してください。
