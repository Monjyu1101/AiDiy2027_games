# アンダーファンタジーの開発と配布

[作品紹介](../README.md)　·　[操作説明](./manual.txt)　·　[冒険ガイド](./guide.html)　·　[動作確認](./verification.md)　·　[画像素材](./images.md)　·　[素材と利用条件](../NOTICE.md)

## 開発環境

この作品は `アンダーファンタジー` フォルダーだけで動作します。以下のコマンドはこのフォルダーで実行してください。

- Windows x64、WebGL 2 対応の描画環境、Python 3、Node.js x64 22.12 以降、npm を使います。初回の取得には、キャッシュがなければネット接続が必要です。
- 単体 EXE の作成には .NET Framework 4.8 の C# コンパイラ、音源の再作成と動画の書き出しには libvorbis と libx264 を含む FFmpeg が必要です。配布したゲームの起動に開発ツールは不要です。

```powershell
python _setup.py
python _setup.py --check
npm.cmd test
python _start.py --no-devtools
```

通常の保存領域で遊ぶには `npm.cmd start`、開発者ツールを開くには `python _start.py`、デモの確認には `python _start.py --demo` を使います。再導入は `python _setup.py --force` です。`--check` では最新版の照会やインストールを行いません。

セットアップと単体 EXE のビルドでは、[ロックファイル](../package-lock.json) の版を下限に Electron の最新安定版を確認します。メジャー更新も対象です。版情報は5分間、Windows x64 用の ZIP はクリーンアップ後も `%USERPROFILE%\.aidiy\cache\electron` に保存します。接続できないときは導入済みの版かロックファイルの版を使います。

依存関係に変更がなければセットアップを省略します。ソース・素材・同梱文書・Electron の版と作成済みの EXE が前回と一致すれば、再ビルドも省略します。`python _build.py --verify` はその場合も既存の EXE のコピーを検証します。作り直すときは `python _build.py --force` を使います。

開発時は Ctrl＋Shift＋I で開発者ツール、Ctrl＋R で再読み込み。開発版のデータは `.check/debug-profile`、検査は `.check/profile` です。通常は Electron のユーザーデータ領域に記録します。通常版と開発版は同時に同じ冒険の書を編集しません。

## ファイル構成

| 場所 | 役割 |
| --- | --- |
| `electron/main.cjs`、`preload.cjs` | ローカルウィンドウ、全画面、キャプチャ、音声素材の読み込み、検証用起動 |
| `src/controller.js`、`input.js` | 画面遷移、入力の統合、固定時間の進行管理 |
| `src/sim` | 地形、移動、衝突、攻撃、敵、金貨、商品、進行状況。DOM や GPU に依存しない |
| `src/sim/preview.js`、`circuit.js` | おためし用の時間と、クリア後のボス連戦用の冒険の書 |
| `src/render` | Three.js の立体造形、インスタンス描画、光源、パララックス、カメラ |
| `src/render/workshop.js`、`cave.js` | 遠景と地形の組み立て、Worker からの頂点配列転送、表示範囲による切替 |
| `src/dimension.js`、`src/render/mona.js` | ４次元立方体の投影と空飛ぶ本のモナ。ショップの看板と同じ頂点と辺を使用 |
| `src/ui`、`src/styles` | メニュー、ショップ、HUD、予告線、演出 |
| `src/profile.js` | セーブの整合性確認と世代管理、音量、キー割り当て |
| `src/audio` | Web Audio の音楽と効果音、場面に応じたクロスフェード |
| `tools/assets` | アイコン、楽譜、楽器と効果音の合成、Ogg Vorbis への変換 |
| `tools/sim`、`tools/check`、`test` | 自動プレイ、画面と入力の検査、単体・結合テスト |
| `tools/build`、`tools/package.mjs` | Windows 配布フォルダー、ZIP、バージョン情報、単体ランチャー |

横移動・ジャンプ・攻撃は X、Y 平面を毎秒120回更新します。高さの基準は足裏です。3D 表示は独立しており、前後方向の奥行きや投影で判定がずれません。地形は `stages.js` の bank が地面、ledge が下から跳び乗る足場、lift が周期移動する橋です。新しいステージを加えたらジャンプの距離とチェックポイントを検査し、`src/sim/guide.js` のデモルートも更新します。

記録は各スロット2世代。所持金と累計支出の和が獲得総額と一致し、ステージ、装備、収集物、移動中の金貨などが範囲内である世代を読み込みます。敵撃破時は金貨を生成し、拾った時にのみ残高へ計上します。終了時に未回収のドロップがあるときは、再開時に復元します。

「12秒おためし」はプレイ中の World の参照関係を保って複製します。乱数列も現在位置から独立させ、実際の購入処理を使って一時的に装備を変更します。体験中のデータは保存せず、終了時に元の World とカメラを戻します。４次元回廊は別の冒険の書で進め、4連勝後のベストタイムと勝利回数だけ本編に反映します。

タイトル表示中に最初の画面の地形を準備します。表示中に次のエリア用の頂点配列を先読みします。転送が間に合わない場合は該当箇所をメインスレッドで生成します。撮影モードはシミュレーションを停止してカメラを操作し、撮影時のみ専用のサイズで描画します。

## 検査

目的に応じて1つずつ実行します。基本の確認には `npm.cmd run check`、ガイドの編集時には `npm.cmd run guide-test` を使います。

```powershell
npm.cmd run check
npm.cmd run simulate
node tools/sim/play.mjs --mode=night
node tools/sim/play.mjs --mode=story
node tools/sim/play.mjs --stage=0,1,3,4,6,7,9,10 --base --low --empty
node tools/sim/soak.mjs --seeds=8
npm.cmd run storage
npm.cmd run tour
npm.cmd run sizes
npm.cmd run sound
npm.cmd run bench
.\node_modules\.bin\electron.cmd . --bench --quick --all
.\node_modules\.bin\electron.cmd . --verify --photo
.\node_modules\.bin\electron.cmd . --verify --screens --shots=entry,through,king,dragon
.\node_modules\.bin\electron.cmd . --verify --ui --shots=home,shop,preview,guide,map
npm.cmd run guide-test
```

`--verify` の検査中は非表示で音声出力も抑えます。ログと画面は `.check` に書き出されます。`--bench` は画面外描画の負荷も含みます。入力・保存の統合検査では Electron に実際のキーとマウス操作を送り、金貨が出る前後、購入、初撃の威力、停止と再開、デモの分離を確認します。

`npm.cmd run tour` ではデモの時間を早送りし、実際の店、ステージ切り替え、全エリアの描画、エンディング、元の記録の保全を検査します。パッド検査は標準配置の Gamepad オブジェクトを模擬します。振動の感触やメーカー固有の入力配置は実機での確認が必要です。

`tools/sim/soak.mjs` は入力を変えながら本編とおためしを行き来します。所持金の収支、移動する物体の座標、保存データの妥当性を確認し、ドロップを回収する直前の記録を別の Profile から読み直します。メモリー内の検査用ストレージを使用します。`npm.cmd run storage` は別の Electron プロセスを使った再起動の検査です。

## 配布と素材の更新

目的ごとに必要なコマンドを選びます。単体 EXE の作成時に画像や楽曲を作り直す必要はありません。

| 目的 | コマンド |
| --- | --- |
| 単体 EXE を検証して配置 | `python _build.py --verify` |
| フォルダー版を作成 | `npm.cmd run build` |
| フォルダー版、ZIP、照合ファイルを作成 | `npm.cmd run release` |
| 配布 ZIP の内容を照合 | `node tools/package.mjs --check-only` |
| 配布版の冒険ガイドを確認 | `.\node_modules\.bin\electron.cmd tools/check/guide.cjs --dist` |
| 配布版でデモの進行を確認 | `.\node_modules\.bin\electron.cmd tools/check/realtime.cjs --dist` |
| ソース ZIP と照合ファイルを作成 | `python tools/build/source.py` |
| アイコン、効果音、楽曲を個別に再作成 | `npm.cmd run icon`、`npm.cmd run foley`、`npm.cmd run music` |
| 冒険ガイドを更新 | `npm.cmd run guide` |
| 確認用の短い動画を作成 | `.\node_modules\.bin\electron.cmd . --verify --film --quick` |
| プレイ映像を書き出す | `npm.cmd run preview` |

`npm.cmd run music` は `tools/assets/scores.mjs` に楽譜のある8曲を生成します。星竜戦の「Starweave」は完成音源 `assets/audio/starweave.ogg` を使います。`src/audio/sound.js` の `sceneOf()` が場所、戦闘、ショップ、エンディングに合わせて全9曲から選びます。

楽譜のある曲を個別に生成する場合は `node tools/assets/music.mjs shop` のように曲 ID を指定します。楽譜の数字は1〜7度、英大文字は上のオクターブ、英小文字は下のオクターブです。各文字が8分音符1個分で、ハイフンは音を伸ばし、ピリオドは休符を置きます。

単体版は `bin/アンダーファンタジー.exe`、フォルダー版と ZIP、照合用の SHA-256 は `dist/` に出力します。フォルダー版と ZIP 版のビルドはいずれも `dist/アンダーファンタジー/` を置き換えます。単体版は起動時に一時フォルダーに展開し、終了後に片付けます。ZIP 版は最初に一度、すべてのファイルを展開してください。セーブは配布フォルダーの外に保存します。

`tools/check/realtime.cjs --dist` は配布フォルダー内の通常のタイトル画面を専用の保存先で読み込み、D キーを入力します。以降はデモの進行を実時間で監視します。結果は `.check/realtime.log` に保存されます。処理に数分かかります。

単体版では、展開中に `tools/build/launch-card.cs` が ZIP 内のタイトル画を表示します。`python _build.py --verify` は同じアートの見本を `.check/launch.png` に出力し、非表示で本体を検査します。`python tools/build/source.py` はソース、素材、テスト、説明書、`NOTICE.md`、`LICENSE` を `dist/アンダーファンタジー-source.zip` にまとめ、収録したファイルを元の内容と照合します。依存パッケージ、実行ファイル、個人の記録はソース ZIP に含めません。

[ガイドの生成処理](../tools/assets/guide.mjs) を編集したときは `npm.cmd run guide` でゲーム内の品物、価格、星飾り、着替え情報とアイコンをまとめ、`docs/guide.html` を更新します。ゲーム画面には `docs/screens` の PNG を使用します。ZIP 版には「冒険ガイド.html」とその付属ファイルも入ります。

`npm.cmd run preview` はゲーム内の入力とオフライン音声合成を用いたプレイ動画を `dist` に書き出します。録画は1920×1080、毎秒60フレームで、実際の端末でのプレイ速度とは独立しています。各場面の初期装備は通しプレイで獲得したものです。`--film --quick` は確認用の小さい動画を `.check` に作ります。

## クリーンアップ

ゲームを閉じ、`python _cleanup.py --dry-run` で対象を確認します。`python _cleanup.py` は単体 EXE、配布フォルダー、Windows 版の ZIP と照合ファイル、`node_modules/`、`.check/`、所定のキャッシュとログを削除します。**開発用の記録や検査結果も削除されます。** 通常の冒険の書、`dist/` 直下のプレイ動画とソース ZIP は残ります。
