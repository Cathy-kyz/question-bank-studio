# 問AI 共用キー用 Worker（Cloudflare）

Gemini の API キーを Cloudflare 側だけに置き、ログイン済みのユーザーが、各ブラウザーでキーを入力せずに「AIに質問」を使えるようにする中継です。

## 手順（無料の Cloudflare アカウントでOK）
1. Node.js が入っているパソコンで、このフォルダー（`ai-worker`）を開く。
2. `npx wrangler login`（ブラウザーで Cloudflare にログイン）。
3. `wrangler.toml` の `ALLOWED_ORIGIN` を、問題集アプリを公開している URL の origin に合わせる（例：`https://<ユーザー名>.github.io`。パスは含めない）。複数ある場合はカンマ区切り。
4. `npx wrangler secret put GEMINI_API_KEY` を実行し、プロンプトに Gemini の API キーを貼り付ける（画面や履歴には残りません。チャットやファイルには書かないでください）。
5. `npx wrangler deploy`。表示された URL（`https://quiz-ai-proxy.<サブドメイン>.workers.dev`）をコピー。
6. リポジトリの `cloud-config.js` に `aiProxyUrl: "<その URL>"` を追加して push。

## 仕組みと注意
- Worker は、送られてきたログイン用 JWT を Neon Data API に試し打ちし、通った人だけ Gemini に中継します。ログインしていない人は使えません。
- Gemini の無料枠は、このキーを使う全員で共有されます。招待コードで友人に題庫を渡している場合、友人（ログインしたアカウント）も使えてしまうので、気になる場合は友人のアカウントを制限するか、この機能を自分専用にしてください。
- 1回の入力は約4万文字までに制限しています。
