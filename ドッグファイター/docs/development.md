# ドッグファイター の開発ガイド

[作品紹介](../README.md)　·　[操作説明](./manual.txt)　·　[空戦の設計資料](./research.md)　·　[画像素材](./images.md)　·　[素材と利用条件](../NOTICE.md)

## 開発を始める

この作品はフォルダー単位で独立しています。以下のコマンドは `ドッグファイター` フォルダーで実行します。Windows x64、WebGL 2 対応の描画環境、Python 3、Node.js x64 22.12 以降、npm を用意してください。EXE の作成には .NET Framework 4.8 の C# コンパイラも使います。

```powershell
python _setup.py
npm.cmd test
python _start.py --no-devtools
```

通常の保存先で遊ぶときは `npm.cmd start` を使ってください。

## 変更箇所を探す

[戦闘処理](../src/sim/battle.js) がミッションと交戦を進め、[飛行モデル](../src/sim/flight.js) が機体を動かし、[空域の描画](../src/render/skyfield.js) が景色や機体を画面に表示します。

| 作業 | 主なファイル |
| --- | --- |
| ウィンドウ、起動引数、Windows の識別情報 | `electron/main.cjs`、`electron/identity.cjs` |
| ゲーム画面から呼べるデスクトップ機能 | `electron/preload.cjs` の `window.desktop` |
| HTML、起動、画面遷移 | `index.html` → `src/app.js` → `src/controller.js` |
| 入力と記録 | `src/input.js`、`src/profile.js`、`src/controller.js` |
| 物理、ルール、リプレイ | `src/sim/` |
| 3D 描画と画像の読み込み | `src/render/`、`src/render/assets.js`、`src/three.js` |
| メニュー、計器、スタイル | `src/ui/`、`src/styles/base.css`、`src/styles/ui.css` |
| 効果音・音量・音楽・読み上げ | `src/audio/sound.js`、`mixer.js`、`music.js`、`radio.js` |
| 警報の優先順位・雨と雷 | `src/sim/alerts.js`、`src/sim/weather.js`。表示と音で条件を共有 |
| 実行時の画像、音声、アイコン | `assets/images/`、`assets/audio/`、`assets/icons/` |
| 操作説明書、原画、紹介画面 | `docs/manual.txt`、`docs/art/`、`docs/screens/` |
| 自動テスト、操作確認、シミュレーション用ツール | `test/`、`tools/check/`、`tools/sim/` |
| 素材の生成、配布版の作成 | `tools/assets/`、`tools/package.mjs`、`tools/build/` |

## 命名と追加のルール

- フォルダーとソース、素材は英小文字と数字で命名し、複数の単語は `-` で区切ります。例は `engine-processor.js`、`icon-small.svg`。作品名、配布ファイル名、既存の Python コマンド、README.md などの定番名はそのまま使います。
- ゲームとテストは ES モジュールの `.js`、Node.js 用の ES モジュールは `.mjs`、Electron のメインプロセスと preload は `.cjs` です。相対 import には拡張子を付け、Three.js は `src/three.js` を経由します。
- 新しい処理は役割に合うフォルダーに置き、テストを `test/<対象>.test.js` に追加します。`npm.cmd test` には構成・命名・モジュール参照を確認する `test/layout.test.js` も含まれます。
- テキストは UTF-8、改行は LF です。字下げは JavaScript が空白2個、Python と C# が4個です。設定は `.editorconfig` にあります。
- Git で空の素材フォルダーを残すには、中に `.gitkeep` を置きます。配布版の作成時は `.gitkeep` を除外します。
- `assets/` 配下の素材は配布版に含まれます。原画や制作メモは `docs/` に、検証画像やログは `.check/` に保存します。素材の参照はモジュールからの相対パスを `new URL(..., import.meta.url)` で解決します。

## 起動と確認

初回は `python _setup.py` でこの作品の `node_modules/` に依存関係を導入します。キャッシュがない場合はネット接続が必要です。`_start.py` と `_build.py` からも、不足している依存関係を導入できます。

セットアップと単体 EXE のビルドでは、[ロックファイル](../package-lock.json) の版を下限に Electron の最新安定版を確認します。メジャー更新も対象です。版情報は5分間、Windows x64 用の ZIP はクリーンアップ後も `%USERPROFILE%\.aidiy\cache\electron` に保存します。接続できないときは導入済みの版かロックファイルの版を使います。

依存関係に変更がなければセットアップを省略します。ソース・素材・同梱文書・Electron の版と作成済みの EXE が前回と一致すれば、再ビルドも省略します。`python _build.py --verify` はその場合も既存の EXE のコピーを検証します。作り直すときは `python _build.py --force` を使います。

| 目的 | コマンド |
| --- | --- |
| 導入状態のみ確認 | `python _setup.py --check` |
| 依存関係を再導入 | `python _setup.py --force` |
| デバッグ起動 | `python _start.py` または `npm.cmd run dev` |
| 開発者ツールを閉じてデバッグ起動 | `python _start.py --no-devtools` |
| デモを全画面でデバッグ起動 | `python _start.py --demo --fullscreen --no-devtools` |
| 通常の保存領域で起動・デモ | `npm.cmd start`、`npm.cmd run demo` |
| 単体テストと構成チェック | `npm.cmd test` |
| Electron の操作テスト | `python _start.py --verify` または `npm.cmd run verify` |
| 単体テストと作品別の操作確認を連続実行 | `npm.cmd run check` |
| アイコンを再生成 | `npm.cmd run icon` |

デバッグ時は Ctrl + Shift + I で開発者ツールの開閉、Ctrl + R で再読み込みができます。`electron/` の変更後は再起動します。デバッグの記録は `.check/debug-profile/`、操作テストは `.check/profile/` に分け、テスト結果を `.check/run.log` に追記します。

## サウンドの確認

`src/audio/music.js` の `sortieMusic()` で出撃とリプレイの曲を決めます。「暁の決戦」「エース対決」と連続迎撃の第3編隊以降では `breaklight.ogg`、それ以外の飛行では `skyline.ogg` を使います。メニュー曲は `hangar.ogg` です。いずれも `assets/audio/` に収録しています。

`npm.cmd run sound` は専用プロフィールでゲーム画面を表示し、空戦を録音します。既定ではスピーカー出力を消音します。記録するのはゲーム内のステレオ出力だけです。マイクや他のアプリの音は取り込みません。画像、音声と測定結果は `.check/` に保存します。

| コマンド | 確認する内容 |
| --- | --- |
| `npm.cmd run sound -- --levels` | 各音量の消音、左右、雨、回避後の無音、音響モード、44.1 / 48 / 96 kHz でのピーク。`levels.json` を出力 |
| `npm.cmd run sound -- --combat` | 射撃距離と時刻を固定し、ゲームの兵装音だけを16秒間レンダリング。`combat.wav` と区間別の `combat.json` を出力。試聴中と終了後の実画面も確認 |
| `npm.cmd run sound -- --transitions` | 一時停止、戻る、リプレイ、BGM の切り替え、試聴の開始と停止。`audio-transitions.json` を出力 |
| `npm.cmd run sound -- --alerts` | 失速、低高度、ミサイル接近とフレア回避。表示と警報の状態を照合 |
| `npm.cmd run sound -- --engine` | 音楽を切った加速、音速突破、コックピット、旋回 |
| `npm.cmd run sound -- --cabin` | 雨天でのコックピット視点の空戦 |
| `npm.cmd run sound -- --night` | 夜間の音響モードでの空戦 |
| `npm.cmd run sound -- --radio --listen` | **音が出ます。** ローカル日本語音声の開始と終了を確認。利用できない環境ではスキップ |

通常の空戦、警報、エンジンの検証では `mix-*.webm` と同名の JSON、実画面の PNG を保存します。JSON の `peaks` は順にシミュレーション時刻、左右の最大絶対値、実効値、コンプレッサーの抑制量、録音開始からの経過秒です。`played` は実際に再生を開始した素材ごとの回数です。高負荷時はゲーム内時刻と録音時間が異なることがあります。

戦闘音の素材は `tools/assets/combat.mjs` で合成します。`node tools/assets/foley.mjs` を実行すると、ゲームと共通の素材一覧 `src/audio/effects.js` を照合してから `assets/audio/foley.bin` を更新します。`node tools/assets/foley.mjs --check` で、書き込まずに生成結果と現在の音源をバイト単位で比較できます。

配布版でも `--verify --visible --sound --combat` を実行し、`combat.json` の `bankSha256` と `Get-FileHash assets/audio/foley.bin` の値を照合できます。比較用 WAV は音楽、エンジン音、警報を切った 48 kHz ステレオで、ゲームと同じ音量設定と出力処理を通しています。

録音中にスピーカーからも音を出す場合のみ `--listen` を追加します。Windows の読み上げ音声は Web Audio の外で再生され、録音には入りません。配布版でも `--verify --visible --sound` の後ろに同じオプションを指定できます。

## 配布とクリーンアップ

| 形式 | コマンド | 出力 |
| --- | --- | --- |
| 単体 EXE | `python _build.py` | `bin/ドッグファイター.exe` |
| 動作確認済みの単体 EXE | `python _build.py --verify` | 新規作成時は合格後に配置 |
| フォルダー | `npm.cmd run build` | `dist/ドッグファイター/` |
| フォルダーと ZIP、SHA-256 | `npm.cmd run release` | `dist/ドッグファイター-win-x64.zip` と `.sha256` |

単体 EXE は未署名で、起動時に Windows の一時フォルダーに展開し、終了時に展開先を削除します。Windows x64、WebGL 2、単体 EXE には .NET Framework 4.8 が必要です。開発用の Python、Node.js、npm は配布先で不要です。

単体 EXE の新規作成時は空の作業フォルダーを使い、`docs/manual.txt` を「はじめに.txt」として、`NOTICE.md` を同名で同梱します。`npm.cmd run build` と `npm.cmd run release` は `dist/ドッグファイター/` 全体を置き換えます。`npm.cmd run build` だけでは既存の ZIP は更新されません。

**クリーンアップは配布用 EXE とデバッグ記録も削除します。** ゲームを終了し、`python _cleanup.py --dry-run` で対象を確認してください。必要なものを退避してから `python _cleanup.py` を実行します。

- 対象は単体 EXE、配布フォルダー、配布 ZIP とハッシュ、`node_modules/`、`.check/` 全体、Python キャッシュと開発ログです。
- ソース、素材、文書、通常版のセーブ、`dist/` 直下の動画やレポートは残ります。

## この構成から新作を始める

この作品のソースと各素材の利用条件は [NOTICE.md](../NOTICE.md) と [LICENSE](../LICENSE) を参照してください。既存の著作権表示と第三者のライセンスを保ちます。

1. 独立した新しいフォルダーに `assets/`、`docs/`、`electron/`、`src/`、`test/`、`tools/` と、この作品直下の設定・文書・ライセンス・HTML・Python ファイルをコピーします。`node_modules/`、`bin/`、`dist/`、`.check/` やキャッシュはコピー不要です。
2. `package.json` の `name`（英小文字・数字・ハイフン）、`productName`（表示名と EXE 名）、`description`、`version`（例 `1.0.0`）、`game.appId`（Windows 用の固有 ID）を変更します。`npm.cmd install --package-lock-only --ignore-scripts` でロックファイルを同期します。
3. 元の作品名と保存キーを検索し、タイトル、セーブ先、画面表示、アイコン、素材、操作テスト、説明書を新作に合わせ、追加素材の出典を記載します。旧作のプロフィール移行処理がある場合は外し、新作が旧作の記録を開かないようにします。
4. 配布版で必要な検証ファイルは `game.diagnostics` に `tools/check/` からのファイル名を列挙します。単体 EXE の `--verify` に加えるオプションは `game.verifyArgs` に指定します。不要ならどちらも空配列にできます。
5. `python _setup.py`、`npm.cmd run check`、`python _build.py --verify` の順で確認します。移植元が手元にない環境でも起動し、セーブや記録が混ざらないことを確認します。
