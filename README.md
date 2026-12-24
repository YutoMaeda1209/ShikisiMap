# ShikisiMap

Vtuberの[敷嶋てとら](https://www.youtube.com/@ch.1676)さんが投稿した動画で紹介されたスポットをまとめたマップウェブサイトです。
現在地周辺のスポット表示や、YouTube動画のプレビューもサポートしています。

## 主な特徴
- 地図表示: `leaflet`と`react-leaflet`によるインタラクティブな地図表示
- スポット一覧: サイドバーでスポットを一覧・フィルタ・選択可能
- 現在地マーカー: ブラウザの位置情報に基づく現在地表示
- 訪問済みスポットの記録: 訪問済みのスポットを記録し、共有できる

## 技術スタック

### フロントエンド

- フレームワーク: React
- ビルド: Vite
- 地図: Leaflet (`leaflet`, `react-leaflet`)
- デザイン: Material Design 3 (MUI)
- その他
  - `react-window`（リスト仮想化）
  - `react-lite-youtube-embed` 動画プレビュー

### バックエンド

- フレームワーク: Gin
- データベース: PostgreSQL, PostGIS, GORM
- 認証基盤: x/oauth2

## クイックスタート
1. DevContainerを使用して開発環境をセットアップする
1. Google CloudでOAuthクライアント (ウェブアプリケーション) を作成し、承認済みのリダイレクトURIに`http://localhost:5173/api/auth/google/callback`を登録する
1. `src/backend/.env.example`を`src/backend/.env`にコピーし、クライアントIDとシークレットを設定する (未設定でもログイン以外は動作する)
1. バックエンドを起動する (テーブルは起動時に作成される)

    ```bash
    cd src/backend
    go run .
    ```

1. 別のターミナルでフロントエンドの開発サーバーを起動する

    ```bash
    cd src/frontend
    npm run dev
    ```

スポットをサイト上で追加、編集するには、一度ログインしてから自分のGoogle Subを確認し、`src/backend/.env`の`ADMIN_GOOGLE_SUB`に設定してバックエンドを再起動してください。Google Subは次のSQLで確認できます。

```sql
SELECT google_sub, display_name FROM users;
```

ブラウザでViteが表示するアドレス（通常は`http://localhost:5173`）にアクセスしてください。

## 本番環境

`main`にpushすると、GitHub Actions (`cd.yml`) が`ci.yml`の検査を通してからイメージを作り、Tailscale経由でサーバーのDockerを操作して`compose.yml`の構成を起動します。サーバー自体は[home-server](https://github.com/YutoMaeda1209/home-server)で管理しています。

DBは毎日4時に`backup`コンテナがCloudflare R2へ保存します。

### GitHubの設定

`production` environmentに、次のSecretsを登録します。

| 名前 | 値 |
| --- | --- |
| `POSTGRES_PASSWORD` | DBのパスワード。URLに埋め込むので英数字だけにする。最初の起動後に変えるときは、DB側も`ALTER USER`で変える |
| `ADMIN_GOOGLE_SUB` | 管理者のGoogle Sub |
| `GOOGLE_OAUTH_CLIENT_ID` | OAuthクライアントのID。リダイレクトURIに`https://map.mendako.dev/api/auth/google/callback`を登録する |
| `GOOGLE_OAUTH_CLIENT_SECRET` | OAuthクライアントのシークレット |
| `BACKUP_REPOSITORY` | `s3:https://<アカウントID>.r2.cloudflarestorage.com/<バケット名>` |
| `BACKUP_PASSWORD` | resticのパスワード。失うとバックアップを復元できない |
| `BACKUP_ACCESS_KEY_ID` | R2のアクセスキーID |
| `BACKUP_SECRET_ACCESS_KEY` | R2のシークレットアクセスキー |

Variablesの`TS_CLIENT_ID`と`TS_AUDIENCE`は、home-serverの手順に従って登録します。

### DBの操作

手元のPCからサーバーのDockerを操作します。

```bash
export DOCKER_HOST=ssh://deploy@shikisimap.taile65cb9.ts.net

# すぐにバックアップする
docker exec shikisimap-backup-1 backup

# 最後のバックアップに戻す (今のデータは消える)
docker exec shikisimap-backup-1 sh -c 'restic dump latest /tmp/shikisimap.dump > /tmp/restore.dump'
docker stop shikisimap-backend-1
docker exec shikisimap-db-1 dropdb -U shikisimap --force shikisimap
docker exec shikisimap-db-1 createdb -U shikisimap shikisimap
docker exec shikisimap-backup-1 pg_restore -d shikisimap --exit-on-error /tmp/restore.dump
docker exec shikisimap-backup-1 rm /tmp/restore.dump
docker start shikisimap-backend-1
```

## コントリビューション
コントリビューションは大歓迎です！バグ報告、機能提案、プルリクエストなど、お気軽にどうぞ。
コントリビューション時は[コントリビューションガイドライン](/.github/CONTRIBUTING.md)を参照してください。スポットの追加基準もこちらに記載しています。

## ライセンス
[ライセンスファイル](/LICENSE)を参照してください。
