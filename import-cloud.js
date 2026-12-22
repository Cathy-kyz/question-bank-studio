// Cloud storage and invite-code sharing of question banks (needs db/schema-banks.sql in Neon). Does nothing unless cloud sync is configured.
(() => {
  const sync = window.CloudSync;
  const card = document.getElementById("cloud-card");
  if (!sync || !sync.enabled() || !card) return;
  card.hidden = false;
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const bankKey = (name) => String(name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "bank";
  const nameOf = (raw) => (raw && typeof raw.name === "object" ? raw.name.ja || raw.name.en || raw.name.zh : raw?.name) || "";
  const say = (text, error) => window.ImportApp?.setNotice(text, error);
  let banks = [];
  let invites = [];

  async function upload(raw, normalized) {
    if (!raw) return false;
    if (!(await ensureSignedIn())) { say("先に index.html の ☁ からログインしてください。/ 请先在 index.html 的 ☁ 登录。", true); return false; }
    try {
      const name = nameOf(raw) || normalized?.id || "bank";
      await sync.rest("/user_banks?on_conflict=user_id,bank_key", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify([{ bank_key: bankKey(name), name, type: raw.type || "generic", topic: window.BankStore.topicIdOf(normalized), data: raw, updated_at: new Date().toISOString() }])
      });
      await refresh();
      return true;
    } catch (error) { say(error.message, true); return false; }
  }

  async function ensureSignedIn() {
    if (sync.state.signedIn) return true;
    try { return await sync.refreshSession(); } catch { return false; }
  }

  async function refresh() {
    if (!(await ensureSignedIn())) {
      $("cloud-status").textContent = "未ログインです。index.html の ☁ からログインしてから、このページを開き直してください。/ 未登录：请先在 index.html 的 ☁ 登录，再重新打开本页。";
      $("cloud-signed-in").hidden = true;
      return;
    }
    $("cloud-status").textContent = `${sync.state.email} · ☁ に保存した問題集は、ログインした自分だけが読めます。招待コードを渡した相手は、その問題集を受け取れます。/ 存在云端的题库只有登录的你能读；拿到邀请码的人可以领取该主题下的题库。`;
    $("cloud-signed-in").hidden = false;
    try {
      banks = (await sync.rest("/user_banks?select=bank_key,name,type,topic,updated_at&order=topic.asc,updated_at.desc")) || [];
      invites = (await sync.rest("/bank_invites?select=code,topic,revoked&revoked=eq.false")) || [];
    } catch (error) { $("cloud-banks").innerHTML = `<p class="empty-note">${esc(error.message)}</p>`; return; }
    const topicTitle = (id) => { const n = window.BankStore.topicNameOf(id); return n.ja || n.en || id; };
    const topics = [...new Set(banks.map((bank) => bank.topic || "general"))];
    $("cloud-banks").innerHTML = banks.length ? topics.map((topic) => {
      const codes = invites.filter((item) => item.topic === topic);
      return `<div class="saved-topic">主題 / 主题: ${esc(topicTitle(topic))}
        ${codes.map((item) => ` · 🔑 <code>${esc(item.code)}</code> <a href="#" data-revoke="${esc(item.code)}">取消 / 撤销</a>`).join("")}
        <button class="btn btn-quiet btn-small" data-invite="${esc(topic)}" type="button">招待コード発行 / 生成邀请码</button></div>
        ${banks.filter((bank) => (bank.topic || "general") === topic).map((bank) => `<div class="saved-row"><div class="saved-info"><strong>${esc(bank.name)}</strong><span>${esc(bank.type || "")}</span></div>
          <div class="workspace-row">
            <button class="btn btn-secondary btn-small" data-get="${esc(bank.bank_key)}" type="button">この端末に取り込む / 导入到本机</button>
            <button class="btn btn-quiet btn-small" data-remove="${esc(bank.bank_key)}" type="button">クラウドから削除 / 从云端删除</button>
          </div></div>`).join("")}`;
    }).join("") : `<p class="empty-note">クラウドにはまだ問題集がありません。取り込み時に「クラウドにも保存」を押してください。/ 云端还没有题库，导入时点“同时存到云端”。</p>`;
  }

  const enc = encodeURIComponent;
  $("cloud-banks").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-get],[data-invite],[data-remove],[data-revoke]");
    if (!button) return;
    event.preventDefault();
    try {
      if (button.dataset.get) {
        const [row] = await sync.rest(`/user_banks?bank_key=eq.${enc(button.dataset.get)}&select=name,data`);
        if (row) await window.ImportApp.load(row.data, `${row.name}.json`);
      } else if (button.dataset.invite) {
        await sync.rest("/bank_invites", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify([{ topic: button.dataset.invite }]) });
        await refresh();
      } else if (button.dataset.revoke) {
        await sync.rest(`/bank_invites?code=eq.${enc(button.dataset.revoke)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ revoked: true }) });
        await refresh();
      } else if (button.dataset.remove && window.confirm("クラウドからこの問題集（と招待コード）を削除しますか？/ 从云端删除此题库（及邀请码）？")) {
        await sync.rest(`/user_banks?bank_key=eq.${enc(button.dataset.remove)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
        await refresh();
      }
    } catch (error) { say(error.message, true); }
  });

  $("redeem-invite").addEventListener("click", async () => {
    const code = $("invite-code").value.trim();
    if (!code) return;
    try {
      const rows = await sync.rest("/rpc/redeem_invite", { method: "POST", body: JSON.stringify({ p_code: code }) });
      if (!rows?.length) return say("招待コードが無効、または取り消されています。/ 邀请码无效或已被撤销。", true);
      for (const row of rows) await window.ImportApp.load(row.data, `${row.name}.json`);
      say(`${rows.length} 件の問題集を受け取りました。/ 已领取 ${rows.length} 套题库。`, false);
      $("invite-code").value = "";
    } catch (error) { say(error.message, true); }
  });

  window.ImportCloud = { upload, refresh };
  refresh();
})();
