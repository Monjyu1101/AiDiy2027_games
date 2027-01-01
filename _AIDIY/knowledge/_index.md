# AiDiy Games の操作ガイド

[作品一覧](../../README.md)　·　[開発方針](../../AGENTS.md)　·　[ギャラリー](../../ゲーム風景/README.md)

## Windows 版の開発環境

Windows x64、WebGL 2 対応の描画環境、Python 3、Node.js x64 22.12 以降、npm を使います。単体 EXE の作成には .NET Framework 4.8 の C# コンパイラ（`csc.exe`）も必要です。初回の依存パッケージと Electron 本体の取得には、キャッシュがなければインターネット接続が必要です。

## Windows 版をルートから操作する

PowerShell でリポジトリのルートを開き、目的に合うコマンドを実行します。

| 目的 | コマンド |
| --- | --- |
| 全作品の開発環境を準備 | `python _setup.py --auto` |
| インストールせず全作品の環境を確認 | `python _setup.py --check` |
| 1作品の依存パッケージを再導入 | `python _setup.py --target 鈴鹿ラリー --force` |
| 全作品の単体 EXE を作成 | `python _build.py --auto` |
| 全作品の EXE を作成し、起動・操作を検証 | `python _build.py --auto --verify` |
| 1作品の EXE を作成し、起動・操作を検証 | `python _build.py --target 鈴鹿ライダー --verify` |
| 全作品の削除予定を表示 | `python _cleanup.py --dry-run` |
| 1作品の生成物を削除 | `python _cleanup.py --target ピンボーラー` |
| 全作品の生成物を削除 | `python _cleanup.py --auto` |

`--auto` と `--target all` は同じ動作です。`--target` には作品名のほか、`suzuka-rally`（鈴鹿ラリー）、`suzuka-rider`（鈴鹿ライダー）、`dogfighter`（ドッグファイター）、`pinballer`（ピンボーラー）、`under-fantasy`（アンダーファンタジー）を使えます。これらの指定時は確認を省略し、指定したコマンドだけを実行します。

引数なしでは `a` で全作品、`y` で作品ごとの選択、`n` で中止します。Enter の既定はセットアップとビルドが `a`、クリーンアップが `n` です。対話式セットアップでは、作業前に続けてビルドする作品も選びます。セットアップだけなら2回目の質問で `n` を選びます。

## 起動とテスト

共通コマンドを変更したときは、ルートで `python -B -m unittest discover -s tests -v` を実行します。対象選択や削除範囲を一時フォルダーで検証できます。

各作品は単独でも動作します。作品のフォルダーで `python _setup.py` を実行すると開発環境が整い、`npm.cmd start` で通常の保存先を使って遊べます。`python _start.py` を実行すると、開発用の設定で起動します。次の例では単体テストと自動操作を確認します。

```powershell
Push-Location .\ドッグファイター
npm.cmd test
python _start.py --verify
Pop-Location
```

単体 EXE の出力先は `<作品名>/bin/<作品名>.exe` です。ビルド時も作品側で開発環境を確認し、不足分を導入します。`--verify` を付けると、作成した EXE での検証に成功してから完成版を置き換えます。作品ごとの操作と追加テストは [開発方針と作品別ガイド](../../AGENTS.md) を参照してください。

単体 EXE は起動時に Windows の一時フォルダーへ展開されます。現行実装では `--verify` の起動・操作テストの待ち時間は1作品あたり最大480秒です。時間切れやファイル使用中のエラーが出たら、対象の検証用ゲームが終了したこと、一時フォルダーの空き容量、PC の負荷を確認し、`--target` でその作品を再試行します。

## クリーンアップと Git

ゲームとデバッグ画面を閉じ、先に `--dry-run` で対象を確認できます。削除前に選択した全作品の削除先を検査します。処理に失敗したときは、末尾に表示された作品と、その作品のエラーを確認してください。

- 削除するのは作品の単体 EXE、`dist/<作品名>/`、対応する `-win-x64.zip` と照合値、`node_modules/`、`.check/`（開発用の記録・画像を含む）、Python キャッシュと所定のログです。
- `bin/` と `dist/` のその他のファイル（録画、レポート、ソース ZIP など）は手元に残り、Git の対象外です。各作品の `docs/screens/` にある紹介画像、`ゲーム風景/`、ブラウザー版、作品の素材・ソース・テストも残します。
- 再度 `python _cleanup.py --dry-run` で残留を、`git status --short --ignored` で Git の除外状態を確認できます。`git add --dry-run --all` では、ステージングせずに追加・変更・削除の候補を確認できます。開発を再開するときは `python _setup.py --auto` を実行します。

## ブラウザー版を単独で確認する

プレイだけなら各作品の `index.html` を WebGL 2 対応のブラウザーで開きます。開発するときは対象の作品で `npm.cmd ci`、`npm.cmd test` の順に実行します。Windows 版の一括コマンドはブラウザー版を変更しません。

| 作品 | 変更後の確認 |
| --- | --- |
| [X鈴鹿ラリー](../../X鈴鹿ラリー/README.md)・[X鈴鹿ライダー](../../X鈴鹿ライダー/README.md) | 配布用の HTML を更新するときは `npm.cmd run build`。出力した `index.html` だけを別のフォルダーにコピーして起動します。 |
| [Xドッグファイター](../../Xドッグファイター/README.md) | `npm.cmd run check` で素材の更新漏れを確認。変更後は `npm.cmd run build` で `offline/` を更新し、ファイルを直接開いて確認します。 |

## GitHub に掲載する前の確認

リポジトリのルートで実行します。次のコマンドはステージングやコミットを行いません。

```powershell
python -B -m unittest discover -s tests -v
python _cleanup.py --dry-run
git status --short --ignored
git check-ignore -v -- bin/example.exe 鈴鹿ラリー/bin/鈴鹿ラリー.exe
git ls-files -- 'bin/**' '*/bin/**' '*/dist/**' '*.exe'
git add --dry-run --all
```

- ルートのテストで共通コマンド、文書内の相対リンク、作品の独立性、Git の除外設定を確認します。Git の作業ツリーでは、追加候補に含まれるファイルを基準にリンク先を調べます。
- `git check-ignore` はどの規則で除外されるかを表示します。追跡済みのものには `.gitignore` が効かないため、`git ls-files` で対象の一覧が空かどうかも確認します。
- ゲーム本体に必要な `assets/`、`test/`、`tools/build/`、ブラウザー版の `index.html` と `offline/` は公開対象です。配布用 EXE、録画、依存パッケージ、利用者の設定や認証情報は含めません。
- 各作品の `NOTICE.md`、`LICENSE`、素材の出典を確認します。[AiDiy 紹介ページ](../../X自己紹介/README.md) のモデルや外部アイコンには個別の条件があります。

## 困ったとき

| 症状 | 確認すること |
| --- | --- |
| `python` や `npm.cmd` が見つからない | `python --version`、`node -p "process.version + ' ' + process.arch"`、`npm.cmd --version` でバージョンと x64 版の Node.js を確認します。 |
| Electron が起動しない | ゲームを閉じ、`python _setup.py --target 作品名 --check` で確認します。再導入が必要なら、作品名を指定したまま `--check` を `--force` に替えます。 |
| EXE が見つからない | ソースには配布物を含めていません。`python _build.py --target 作品名 --verify` の完了後に、その作品の `bin/` を開きます。 |
| EXE の配布後に説明書が古い | 作品内の `docs/manual.txt` を更新して再ビルドします。配布用 ZIP も更新する場合は作品内で `npm.cmd run release` を実行します。 |
| GitHub で HTML の代わりにソースが表示される | ファイルを端末に取得してブラウザーで開きます。紹介ページは [専用のプレビュー](../../X自己紹介/README.md) を使います。 |
