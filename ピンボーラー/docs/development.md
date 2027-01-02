# ピンボーラーの開発と配布

[作品紹介](../README.md)　·　[操作説明](./manual.txt)　·　[画面で見る遊び方](./screens.md)　·　[動作確認](./verification.md)　·　[素材と利用条件](../NOTICE.md)

この作品は Windows x64 向けの Electron と Three.js を使い、フォルダー単位で独立しています。ゲーム本体は ES モジュールで構成し、プレイ中にサーバーや外部の CDN を使いません。

## 開発環境

`ピンボーラー` フォルダーで PowerShell を開きます。WebGL 2 に対応した描画環境、Python 3、Node.js x64 22.12 以降、npm が必要です。単体 EXE の作成には .NET Framework 4.8 の C# コンパイラ（`csc.exe`）も使います。

```powershell
python _setup.py
python _setup.py --check
python _start.py --no-devtools
```

初回はキャッシュまたはネット接続が必要です。`_setup.py` はこの作品の `node_modules/` に依存パッケージを導入します。`--check` は検査のみ、`--force` は依存パッケージの再導入です。

セットアップと単体 EXE のビルドでは、[ロックファイル](../package-lock.json) の版を下限に Electron の最新安定版を確認します。メジャー更新も対象です。版情報は5分間、Windows x64 用の ZIP はクリーンアップ後も `%USERPROFILE%\.aidiy\cache\electron` に保存します。接続できないときは導入済みの版かロックファイルの版を使います。

依存関係に変更がなければセットアップを省略します。ソース・素材・同梱文書・Electron の版と作成済みの EXE が前回と一致すれば、再ビルドも省略します。`python _build.py --verify` はその場合も既存の EXE のコピーを検証します。作り直すときは `python _build.py --force` を使います。

## 起動とテスト

| コマンド | 用途 |
| --- | --- |
| `python _start.py` | 開発者ツールを開いてデバッグ。Ctrl + Shift + I で開閉、Ctrl + R で再読込 |
| `python _start.py --no-devtools --demo` | 開発用のプロファイルでデモを再生 |
| `npm.cmd start` | 通常の保存先を使用して起動 |
| `npm.cmd test` | Node.js で構成とロジックを検査 |
| `python _start.py --verify --quick --systems` | Electron の非表示ウィンドウで実操作と描画を確認 |
| `npm.cmd run check` | 単体テスト、コース間隔と操作の検査。検証画像は `.check/` に出力 |
| `npm.cmd run sizes` | ウィンドウの縦横比ごとにメニューの収まりを検査 |
| `npm.cmd run sound` | 効果音と曲の読み込み、音量、左右、消音を実測。audio-test.wav と JSON を出力 |
| `npm.cmd run bench` | 描画条件別の GPU 同期待ち込みの時間を game-bench.json に出力 |
| `npm.cmd run bench -- --compare` | 3視点で描画時間を比較。画面外を除外する前後で全画素が一致するかも検査 |
| `npm.cmd run live` | デモ進行中の実フレーム間隔と解像度を .check/live.json に出力 |
| `npm.cmd run storage` | 診断プロファイルに記録を保存し、次のプロセスで読み出して再生 |
| `npm.cmd run preview` | デモ入力・実際の描画とミキサーから音声付きプレイ動画を .check に出力。FFmpeg を使用 |
| `npm.cmd run preview -- --hires` | 視点切替版を 1600 × 900、60 fps で preview.mp4 に出力 |
| `npm.cmd run preview -- --aboard` | 同じ打球をボール視点だけで 1280 × 720、60 fps の aboard.mp4 に出力 |
| `npm.cmd run cues` | 「今だ！」の表示に対して反応時間を変えながら打ち返しを検査 |
| `node tools/sim/cues.mjs 10 .03` | 30ミリ秒のタップを模擬。`--manual` を付けると短押しアシストを解除 |
| `node tools/sim/launch.mjs` | 発射強度を変えてレーンと盤面への進入を確認 |
| `node tools/sim/play.mjs 20` | プレイヤーの精度を変えて連続プレイ |
| `node tools/sim/traffic.mjs 120 --vary` | 3球の立体的な距離を測定。レール上の追突・出入口と盤面を検査 |
| `node tools/sim/traffic.mjs 120 --vary --nudge` | 台ゆらしを混ぜたマルチボールの接触検査 |
| `npm.cmd run verify -- --photo --screens --clean --shots=1083-2,4650-5` | デモのステップと被写体番号を指定したフォトモードの検査 |
| `node tools/sim/clearance.mjs` | レールと球の間隔を実際の描画用三角形から測定 |
| `node tools/sim/eyes.mjs 9 60` | 球から見た視点の位置と向きの変化を9試合、毎秒60回検査 |
| `node tools/sim/eyes.mjs 60 144 --nudge --controls` | 台ゆらしを加え、再生バー表示中のカメラと台や他の球との間隔を検査 |
| `node tools/sim/flight.mjs 60` | ラッシュ中の龍の全頂点と台・レール・通常視点の視線を毎秒60回検査 |
| `npm.cmd run verify -- --dragon --screens` | 龍の形状と飛行中の画角を複数の位置で撮影 |
| `python _build.py --verify` | Windows 用の単体 EXE を検証し、新規作成時は合格後に `bin/` へ配置 |
| `npm.cmd run release` | dist にフォルダー版、ZIP、SHA-256 照合用ファイルを作成 |
| `node tools/package.mjs --check-only` | ZIP 内のファイルと展開元を照合 |
| `python _cleanup.py --dry-run` | ビルド・依存関係・診断結果の削除予定を表示 |

検証時の追加オプションは `--visible` で非アクティブ表示、`--listen` で実音出力、`--software` でソフトウェア描画、`--hidpi` で OS の拡大率を使用します。診断の結果は `.check/run.log` に追記されます。検証は1プロセスずつ実行してください。

## プレイ映像の再作成

`npm.cmd run preview -- --hires` と `npm.cmd run preview -- --aboard` は、同じ入力列を使って視点を変えた動画を作成します。通常のゲームプレイや録画の再生に FFmpeg は不要です。動画を書き出す時だけ PATH 上の ffmpeg.exe を利用します。

| 撮影したファイル | 手元に保管するときの名前の例 |
| --- | --- |
| `.check/preview.mp4` | `dist/ピンボーラー-プレイ映像.mp4` |
| `.check/aboard.mp4` | `dist/ピンボーラー-ボール視点.mp4` |
| `.check/opening.mp4` | `dist/ピンボーラー-10秒.mp4` |

10秒版は視点切替版から次のコマンドで作成できます。`ピンボーラー` フォルダーで実行してください。既存の `.check/opening.mp4` は上書きされます。

```powershell
ffmpeg.exe -nostdin -v error -y -threads 2 -t 10 -i .check/preview.mp4 `
  -filter_threads 1 -vf 'fps=30,scale=960:540:flags=lanczos,fade=t=out:st=9.7:d=0.267' `
  -af 'afade=t=out:st=9.6:d=0.39' -c:v libx264 -threads 2 -preset fast -crf 20 `
  -maxrate 3500k -bufsize 5700k -pix_fmt yuv420p -g 60 -c:a aac -b:a 128k `
  -movflags +faststart .check/opening.mp4
```

録画を残すときはクリーンアップの前に `dist/` 直下などへコピーしてください。動画は Git の管理対象外です。配布ビルドは動画の内容を変更しません。`.check/preview.json` と `.check/aboard.json` には得点、見せ場の時刻、音声のピークも記録されます。

## ファイル構成とリプレイの仕組み

| 場所 | 内容 |
| --- | --- |
| electron/ | ウィンドウ、アプリ識別、サンドボックス、音源読込、画面保存、診断の起動 |
| index.html、src/app.js | 初期化、ロード画面、フレーム更新 |
| src/controller.js、input.js、profile.js | 画面遷移、入力、設定、モードごとの記録 |
| src/sim/table.js、physics.js | +X が台の右、+Z が手前、+Y が上。球の直径を1として壁・バンパー・フリッパー・球間の衝突を解決 |
| src/sim/rails.js | 中心線を弧長に沿ってサンプルし、球、レール、カメラに共通の姿勢を供給 |
| src/sim/rings.js | 頂点までの移動時間をレールの速度から求め、龍門の音と判定を同期 |
| src/sim/match.js | 240 Hz の固定刻みで進行、得点、救済、マルチボール、入力の立ち上がりを管理 |
| src/sim/guide.js | 実際の物理計算で打ち返しの合図を作成 |
| src/sim/aim.js、src/ui/aim.js | 独立した複製で次のブーストを計算し、台とミニマップに着弾予測を表示 |
| src/sim/replay.js、pilot.js | 入力変化と乱数シードによる再現、実スイッチと同じ制約の自動プレイ |
| src/sim/demo.js、practice.js | 自動プレイの見せ場の先読み、練習への引き継ぎ、巻き戻し |
| src/sim/resume.js | 中断した試合を先頭から再計算し、プレイ可能な状態と録画を復元 |
| src/render/ | Three.js の描画、盤面・金属・立体軌道、反射、照明、カメラ、エフェクト、画質制御 |
| src/render/visibility.js、contact.js | カメラごとの画面外の部品の除外、打ち返し時の銀球に映るゴム・盤面・空 |
| src/render/dragon-form.js、dragon.js | 断面をつないで造形した龍と、43本のボーンを使った飛翔。ラッシュ開始からの時間で姿勢を決定 |
| src/render/flipper.js、wake.js | 当たり判定と同じ断面で造形したフリッパー、発射・ブーストの速度に合わせた光の輪 |
| src/render/photo.js、sight.js、balls.js | 撮影専用の視点、銀球への視線を遮る三角形の検査、撮影中だけ作る局所反射マップ |
| src/ui/、src/styles/ | メニュー、SVG タイトル、Canvas HUD、ミニマップ |
| src/audio/ | Web Audio のミックス、ループ、定位、リミッター。全4曲が同時に再生を開始。タイムアタックでも龍星ラッシュ中は拍の合う通常曲とラッシュ曲を重ねる |
| assets/ | 画像・音源・アプリアイコン。実行時に読み込む完成品 |
| tools/ | アセット生成、配布物作成、実行検査、物理テスト |
| test/ | Node 標準のテストランナー用ファイル |

スロー時は物理ステップの長さを保ったまま、実時間あたりのステップ数を減らします。タイムアタックはスローも含めたプレイ時間を加算します。再生には物理スイッチの変化とスロー設定を使います。表示用の乱数とシミュレーション用の乱数は独立しています。物理定数や入力の意味が変わる修正では、過去のリプレイの互換性を確認してください。

再生バーの時刻は発射待ちを含み、メニューでの一時停止は含みません。60ステップごとの経過時間と見せ場の種類・位置を任意フィールドに収め、これらがない古い記録は物理ステップ数で移動します。再生中は1200ステップごとに乱数・接触履歴・レールの座標軸を含む状態をメモリ上に複製し、早戻し時の再計算を短縮します。v2 の記録から龍門に対応し、v1 の再生では龍門の得点と合図を無効にします。

v3 ではレール上の球同士と、立体コースから盤面への合流にも接触判定を適用します。v1 と v2 の再生では以前の物理挙動を使います。

台ゆらしを入力すると、その時点までの変化列も含めてスイッチ部分を5ビットから8ビットへ拡張し v4 とします。上位の3ビットは台ゆらしの左・奥・右です。台ゆらしを使わなかった試合は v3 のままです。練習の巻き戻しにも同じ8ビットを使います。

中断データはモードごとに1件です。保存対象は v3 または v4 の途中までの入力列と表示に使う視点、保存日時、照合用の状態です。再開前に初期シードと入力で同じ試合を作り、ステップ数・得点・球番号・フェーズ・時刻・見せ場を照合します。中断時の座標を外から書き込む処理はありません。再開の決定時にそのスロットを空にして、同じ録画を継続します。上限は物理時間45分、入力変化48,000件です。

ボール視点の「画面に合わせる」では、Director が左右のフリッパーの静止位置を画面に投影し、並び順を調べます。両方が画面内に収まらない場合はカメラの向きで判断し、真横付近では直前の向きを保ちます。発射レーンと通常視点では台の左右を使います。フリッパーと台ゆらしの左右は押した時点で決まり、リプレイには変換後のスイッチが記録されます。

短押しアシストは入力時だけ適用します。リプレイにはフリッパーの上昇終了まで補った後のスイッチを記録します。リプレイからの練習では読み取り位置と物理状態を複製し、過去の入力を短時間だけ再計算して巻き戻し用の履歴を準備します。練習での操作は元の記録に書き込みません。

デモ中の C は試合と自動操作の乱数・判断状態を複製して見せ場を探します。該当する動作の約1秒前まで元の自動操作を実行します。R では直近約30秒の履歴を練習用に複製します。練習から戻ると、元の自動操作と視点を復元します。

## 配布と記録の保存先

- 単体版は `bin/ピンボーラー.exe` です。Windows の一時フォルダー内の専用ディレクトリに展開し、終了時に削除します。フォルダー版の EXE は周辺の DLL や resources とセットです。
- 通常版の設定と成績は Electron のユーザープロファイルの localStorage に `pinballer.1.` を付けて保存します。開発版は `.check/debug-profile`、診断は `.check/profile` に分離しています。
- フォルダー版は `npm.cmd run build`、ZIP と SHA-256 の作成は `npm.cmd run release` です。どちらも `dist/ピンボーラー/` を置き換えます。`docs/manual.txt` は「はじめに.txt」として、`NOTICE.md` は同名で同梱されます。

## クリーンアップ

ゲームを閉じ、`python _cleanup.py --dry-run` で確認します。`python _cleanup.py` は単体 EXE、生成した配布フォルダーと ZIP、その照合ファイル、`node_modules/`、`.check/` と所定のキャッシュ・ログを削除します。**開発用の記録、検証画像、`.check/` 内の録画も削除されます。** 通常版のセーブや `dist/` 直下の録画は残ります。

## 素材を再生成する場合

実行用の素材は同梱済みです。アイコンは `npm.cmd run icon`、効果音は `npm.cmd run foley`、タイトル・通常・ラッシュの3曲は `npm.cmd run music` で作り直せます。タイムアタック曲「Dragon Clock」は完成音源 `assets/audio/dragonclock.ogg` を使います。曲の Ogg Vorbis 書き出しには FFmpeg を使います。画像の来歴は [画像素材と生成時の指定](./images.md) にあります。
