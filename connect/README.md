# BCH Connect 1.0 • Windows 64 bit

## 使い方

1. ビルド済みのWindows版をお持ちの場合はZIPを展開し、BCH-Connect.exe を起動します。Pythonのインストールは不要です。実行ファイルは未署名です。
2. 既定ブラウザで開いた「BCH CONNECT」の工場欄から対象を選びます。初期選択は一番新しいセーブのある工場です。GitHub Pagesのタブとは独立しています。
3. セーブ更新を5秒間隔で確認し、解析が終わり次第反映します。Steamの画像は対応形式のみ自動取得。画像がなくても台帳は利用できます。手動でファイルを選ぶと自動更新は一時停止します。
4. 最小化して使えます。ブラウザを閉じたらアプリの「生産・設備台帳を開く」で再表示。アプリを閉じると接続終了です。再起動ごとにアドレスは変わります。
5. Windowsログイン時に自動起動する場合だけ、設定用フォルダを開き、EXEのショートカットを置きます。解除時はショートカットを削除します。

## 仕様と制限

標準の AppData/Local/AlchemyFactory/Saved/SaveGames 配下の各工場を読み取ります。同期用の複製は不要です。解析用のページとデータは127.0.0.1で同じPCのみに提供します。起動中のローカルURLは共有しないでください。セーブ自体の変更・外部へのアップロードは行いません。スマホやLANからは接続できません。
設備台帳は試験版で、保存時点の設定数です。非対応の形式、250 MBを超えるセーブ、一部の履歴は解析できない場合があります。欠測は集計対象外です。

## ソースからビルドする場合

このリポジトリ全体を取得し、connect フォルダ内で最初に python prepare.py を実行してください。GitHubのソースZIPにビルド済みEXEは含まれません。Python 3.10、PyInstaller 6.19 を使用。connect.py と site フォルダがある場所で次のコマンドを実行します。

    python -m PyInstaller --onefile --windowed --name BCH-Connect --add-data "site;site" connect.py

ソースは GPL-3.0-or-later。HTML内のライセンスと site/FACTORY.md、site/SOURCES.md、site/DISPATCH-SOURCES.md を参照してください。