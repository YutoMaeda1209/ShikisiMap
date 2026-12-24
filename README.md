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

## コントリビューション
コントリビューションは大歓迎です！バグ報告、機能提案、プルリクエストなど、お気軽にどうぞ。
コントリビューション時は[コントリビューションガイドライン](/.github/CONTRIBUTING.md)を参照してください。スポットの追加基準もこちらに記載しています。

## ライセンス
[ライセンスファイル](/LICENSE)を参照してください。

| a | b | c |
|---|---|---|
| 1 | 2 | 3 |
