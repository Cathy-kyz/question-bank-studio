// Neon の接続先 URL を入れるとクラウド同期が有効になります。空のままなら、これまでどおりブラウザー内だけに保存します。
// どちらも公開してよい URL です（パスワードや API キーは入れないでください）。
//   authUrl    : Neon Console > Auth の「Auth URL」。例 https://ep-xxx.neonauth.<region>.aws.neon.tech/neondb/auth
//   dataApiUrl : Neon Console > Data API の URL（末尾は /rest/v1）。例 https://ep-xxx.apirest.<region>.aws.neon.tech/neondb/rest/v1
window.CLOUD_CONFIG = { authUrl: "", dataApiUrl: "" };
