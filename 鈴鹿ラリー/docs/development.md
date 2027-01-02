# 鈴鹿ラリー の開発ガイド

[作品紹介](../README.md)　·　[操作説明](./manual.txt)　·　[ジャンプ練習](./jumps.md)　·　[走行音と車内視点](./sound.md)　·　[素材と利用条件](../NOTICE.md)

## 開発を始める

この作品はフォルダー単位で独立しています。以下のコマンドは `鈴鹿ラリー` フォルダーで実行します。Windows x64、WebGL 2 対応の描画環境、Python 3、Node.js x64 22.12 以降、npm を用意してください。EXE の作成には .NET Framework 4.8 の C# コンパイラも使います。

```powershell
python _setup.py
npm.cmd test
python _start.py --no-devtools
```

通常の保存先で遊ぶときは `npm.cmd start` を使ってください。

## 変更箇所を探す

車の接地と跳躍は [走行処理](../src/sim/race.js)、12か所の起伏は [コース定義](../src/sim/track.js)、タイヤと車体の姿勢は [描画処理](../src/render/stance.js) で確認できます。

| 作業 | 主なファイル |
| --- | --- |
| ウィンドウ、起動引数、Windows の識別情報 | `electron/main.cjs`、`electron/identity.cjs` |
| ゲーム画面から呼べるデスクトップ機能 | `electron/preload.cjs` の `window.desktop` |
| HTML、起動、画面遷移 | `index.html` → `src/app.js` → `src/controller.js` |
| 入力と記録 | `src/input.js`、`src/profile.js`、`src/controller.js` |
| 物理、ルール、リプレイ | `src/sim/` |
| 3D 描画と画像の読み込み | `src/render/`、`src/render/assets.js`、`src/three.js` |
| メニュー、計器、スタイル | `src/ui/`、`src/styles/base.css`、`src/styles/ui.css` |
| 音声の再生・合成 | `src/audio/`。入口は `sound.js` |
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

## サウンドと車内視点

- `src/audio/sound.js` の `mixDefaults` で音量の初期値を管理します。`motor.js` のエンジン合成を AudioWorklet とループ再生で共有します。発進前の回転計と音は `engineDemand` を参照します。
- メニュー曲「Asahi」のマスターは `node tools/assets/music.mjs` で `.check/audio-lab/theme.wav` に書き出せます。FFmpeg がある環境では `--encode` を加えて配布用 Ogg を更新できます。走行曲「Gravel Comet」は `assets/audio/gravel.ogg` に完成音源を収録しています。
- `electron/music.cjs` が読み込むのは `asahi` と `gravel` の2曲です。`src/audio/music.js` で初回だけ48 kHzのステレオに展開します。走行曲は発進前に準備し、メニュー曲と別々に再生位置を記録します。全体音量または BGM が0％の間は新たに曲を読み込みません。
- `npm.cmd run verify -- --audition` は、車外と車内で同じ5秒間の試聴を再生し、それぞれに1秒の余韻を取って `.check/drive.wav` にまとめます。各区間の信号と停止後の無音を確認します。
- `npm.cmd run verify` は設定画面、試聴、44.1 kHz と 48 kHz のオフライン出力、エンジンの代替再生を検査します。画面を表示するには `npm.cmd run verify -- --visible` を使います。配布版は `--verify --visible` でタイトル、曲、試聴、発進、ジャンプ、着地、車内視点を検査します。
- `npm.cmd run roadtest -- --seconds=600` で10分間、ウィンドウを表示して走行します。テスト中はスピーカー出力を消音し、最終段の左右の信号を間欠的に採取します。`.check/` 内のセッション別の `run.jsonl` に音声の状態、ピーク、実効値、動作中の音源数を記録します。
- `npm.cmd run roadtest -- --seconds=600 --continuous` では、最終出力から分岐した AudioWorklet でも連続計測します。`audio.stream` の `frames` は処理したステレオフレーム数、`clipped` は振幅が ±1 に達したサンプル数、`silentL` と `silentR` はブロック全体がほぼ無音だったフレーム数の累計です。無音を調べるときは前後の差を取り、一時停止や画面遷移と照合します。`clockChanges` は音声クロックの補正回数です。録音ファイルは作りません。
- 車内の計器は `src/render/instruments.js`、グローブやステアリングは `steering.js`、後方カメラは `mirror.js` で調整します。4:3 と 16:9 の両方でミラー、地図、回転計、距離計が重ならないことを確認します。

## 配布とクリーンアップ

| 形式 | コマンド | 出力 |
| --- | --- | --- |
| 単体 EXE | `python _build.py` | `bin/鈴鹿ラリー.exe` |
| 動作確認済みの単体 EXE | `python _build.py --verify` | 新規作成時は合格後に配置 |
| フォルダー | `npm.cmd run build` | `dist/鈴鹿ラリー/` |
| フォルダーと ZIP、SHA-256 | `npm.cmd run release` | `dist/鈴鹿ラリー-win-x64.zip` と `.sha256` |

単体 EXE は未署名で、起動時に Windows の一時フォルダーに展開し、終了時に展開先を削除します。Windows x64、WebGL 2、単体 EXE には .NET Framework 4.8 が必要です。開発用の Python、Node.js、npm は配布先で不要です。

単体 EXE の新規作成時は空の作業フォルダーを使い、`docs/manual.txt` を「はじめに.txt」として、`NOTICE.md` を同名で同梱します。`npm.cmd run build` と `npm.cmd run release` は `dist/鈴鹿ラリー/` 全体を置き換えます。`npm.cmd run build` だけでは既存の ZIP は更新されません。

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
