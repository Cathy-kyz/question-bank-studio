// Neon の接続先 URL を入れるとクラウド同期が有効になります。空のままなら、これまでどおりブラウザー内だけに保存します。
// どちらも公開してよい URL です（パスワードや API キーは入れないでください）。
//   authUrl    : Neon Console > Better Auth > Configure Auth の Auth Base URL
//   dataApiUrl : Neon Console > Data API の URL（末尾は /rest/v1）
//   aiProxyUrl : 問AI の共用キー用 Worker の URL（任意。ai-worker/README.md 参照）。空なら各ブラウザーで自分のキーを使います
window.CLOUD_CONFIG = {
  authUrl: "https://ep-muddy-surf-bikjz6mg.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth",
  dataApiUrl: "https://ep-muddy-surf-bikjz6mg.apirest.c-5.ap-southeast-1.aws.neon.tech/neondb/rest/v1",
  aiProxyUrl: ""
};
