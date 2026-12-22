// Small sign-in / sync dialog for cloud-sync.js. Does nothing unless cloud-config.js has URLs.
(() => {
  const sync = window.CloudSync;
  if (!sync || !sync.enabled()) return;
  const host = document.querySelector(".topbar-right");
  if (!host) return;

  const style = document.createElement("style");
  style.textContent = `
    #cloud-dialog { border: 1px solid var(--line, #d9dce6); border-radius: 12px; padding: 20px; max-width: 340px; width: calc(100% - 32px); }
    #cloud-dialog form { display: grid; gap: 10px; }
    #cloud-dialog input { padding: 8px 10px; font: inherit; }
    #cloud-dialog .cloud-row { display: flex; gap: 8px; flex-wrap: wrap; }
    #cloud-dialog button { padding: 8px 12px; font: inherit; cursor: pointer; }
    #cloud-dialog .cloud-status { font-size: 13px; min-height: 1.4em; }
    #cloud-dialog .cloud-error { color: #b3261e; }`;
  document.head.appendChild(style);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "language-button";
  button.id = "cloud-button";
  button.textContent = "☁";
  button.setAttribute("aria-label", "クラウド同期 / 云同步");
  host.appendChild(button);

  const dialog = document.createElement("dialog");
  dialog.id = "cloud-dialog";
  dialog.innerHTML = `
    <form method="dialog">
      <strong>クラウド同期 / 云同步</strong>
      <div class="cloud-status" id="cloud-status" role="status"></div>
      <div id="cloud-signed-out">
        <label>Email<br><input id="cloud-email" type="email" autocomplete="username"></label>
        <label>Password<br><input id="cloud-password" type="password" autocomplete="current-password"></label>
        <div class="cloud-row">
          <button type="button" id="cloud-signin">ログイン / 登录</button>
          <button type="button" id="cloud-signup">新規登録 / 注册</button>
        </div>
      </div>
      <div id="cloud-signed-in" class="cloud-row" hidden>
        <button type="button" id="cloud-sync">今すぐ同期 / 立即同步</button>
        <button type="button" id="cloud-signout">ログアウト / 退出</button>
      </div>
      <div class="cloud-row"><button value="close">閉じる / 关闭</button></div>
    </form>`;
  document.body.appendChild(dialog);

  const $ = (id) => dialog.querySelector(`#${id}`);
  const render = (s) => {
    $("cloud-signed-out").hidden = s.signedIn;
    $("cloud-signed-in").hidden = !s.signedIn;
    const status = $("cloud-status");
    status.classList.toggle("cloud-error", Boolean(s.error));
    status.textContent = s.error
      || (s.syncing ? "同期中… / 同步中…" : s.signedIn ? `${s.email}${s.lastSync ? ` · 最終同期 ${new Date(s.lastSync).toLocaleTimeString()}` : ""}` : "未ログイン / 未登录");
    button.textContent = s.signedIn ? "☁✓" : "☁";
  };
  sync.onChange(render);
  render({ enabled: true, ...sync.state });

  // Banks the user stored in the cloud appear on every signed-in device without a manual step.
  const SKIP_KEY = "ccarf-cloud-skip";
  let pulling = null;
  const pullBanks = () => (pulling ??= pullBanksOnce().finally(() => { pulling = null; }));
  const pullBanksOnce = async () => {
    try {
      const skip = new Set(JSON.parse(localStorage.getItem(SKIP_KEY) || "[]"));
      const rows = (await sync.rest("/user_banks?select=bank_key,name,data")) || [];
      const have = new Set(window.QuizApp?.bankNames?.() || []);
      const nameKey = (bank) => (bank.name && typeof bank.name === "object" ? bank.name.ja || bank.name.en || bank.name.zh : bank.name);
      let added = 0;
      for (const row of rows) {
        try {
          const bank = window.BankStore.normalizeBank(row.data, `${row.name}.json`);
          const key = nameKey(bank);
          if (have.has(key) || skip.has(key)) continue;
          await window.BankStore.saveImportedBank(bank);
          have.add(key); added += 1;
        } catch { /* skip a bank that cannot be read */ }
      }
      if (added) await window.QuizApp?.reloadBanks();
    } catch { /* the bank tables may not exist; sync of progress still works */ }
  };
  const run = async (task) => {
    try {
      const result = await task();
      if (result?.pulled) window.QuizApp?.refreshIfIdle();
    } catch { /* the error text is already shown by onChange */ }
    if (sync.state.signedIn) await pullBanks();
  };
  const credentials = () => [$("cloud-email").value.trim(), $("cloud-password").value];
  button.addEventListener("click", () => dialog.showModal());
  $("cloud-signin").addEventListener("click", () => run(async () => { await sync.signIn(...credentials()); return sync.sync(); }));
  $("cloud-signup").addEventListener("click", () => run(async () => { await sync.signUp(...credentials()); return sync.sync(); }));
  $("cloud-sync").addEventListener("click", () => run(() => sync.sync()));
  $("cloud-signout").addEventListener("click", () => sync.signOut());

  // Resume an existing session and sync once on page load.
  run(async () => (await sync.refreshSession()) ? sync.sync() : null);
})();
