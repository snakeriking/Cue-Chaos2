# ゲームの公開方法 (Deployment Guide)

このゲームをインターネット上で公開し、他の人にリンクを共有して遊んでもらうための手順です。
Next.js製アプリケーションのため、**Vercel** を使用するのが最も簡単で推奨される方法です。

## 方法1: Vercelへのデプロイ (推奨)

VercelはNext.jsの開発元が提供するホスティングサービスで、個人利用は無料です。

### 手順

1.  **GitHubにコードをアップロードする**
    *   このプロジェクトをGitHubのリポジトリにプッシュしてください。
    *   まだGit管理していない場合は、以下のコマンドで初期化・コミット・プッシュを行ってください。
        ```bash
        git init
        git add .
        git commit -m "Initial commit"
        # GitHubで新しいリポジトリを作成し、そのURLを設定
        git branch -M main
        git remote add origin <あなたのリポジトリURL>
        git push -u origin main
        ```

2.  **Vercelにログイン/登録**
    *   [Vercel公式サイト](https://vercel.com/) にアクセスし、GitHubアカウントでログインします。

3.  **プロジェクトのインポート**
    *   ダッシュボードの「Add New...」 -> 「Project」を選択します。
    *   GitHubのリポジトリ一覧から、このゲームのリポジトリの「Import」ボタンを押します。

4.  **デプロイ設定**
    *   Framework Presetが `Next.js` になっていることを確認します。
    *   Build Command等はデフォルトのままで大丈夫です。
    *   「Deploy」ボタンを押します。

5.  **完了**
    *   デプロイが完了すると、公開URL (例: `ohajikigame.vercel.app`) が発行されます。
    *   このURLを友だちに送れば、PCやスマホのブラウザで遊んでもらえます！

## 方法2: Netlifyへのデプロイ

Netlifyも同様に無料で使えるホスティングサービスです。

1.  GitHubにコードをプッシュします。
2.  [Netlify](https://www.netlify.com/) にログインし、「Add new site」 -> 「Import an existing project」を選択します。
3.  GitHubを選択し、リポジトリを選びます。
4.  Build settingsは通常自動検出されます (Build command: `npm run build`, Publish directory: `.next` または `out` ですが、Next.jsの場合はNetlify Pluginが自動処理してくれます)。
5.  「Deploy site」を押します。

## 注意点

*   **データの保存**: 現在の実装では、リロールチケットやランキングは `localStorage` (ブラウザごとの保存) を使用しています。そのため、**他の人のスコアやチケット状況は共有されません**。
    *   Aさんがプレイしても、Bさんのランキングには反映されません。
    *   完全にオンラインでランキングを共有したい場合は、FirebaseやSupabaseなどのデータベース連携が必要になります（今回は実装に含まれていません）。

*   **スマホ対応**: 基本的なレスポンシブ対応はしていますが、画面サイズによっては見え方が異なる場合があります。
