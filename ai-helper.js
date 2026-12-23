// "問AI": asks Gemini about the current question. The API key stays in this browser's localStorage only
// (key "ccarf-ai"); it is never part of the synced progress data and never leaves the browser except in the request to Google.
(() => {
  const STORE = "ccarf-ai";
  const DEFAULT_MODEL = "gemini-flash-latest";
  const FALLBACK_MODEL = "gemini-flash-lite-latest";
  const T = {
    ja: { ask: "🤖 AIに質問", title: "AIの解説", placeholder: "続けて質問（例：なぜBは違う？）", send: "送信", thinking: "考え中…", needKey: "Gemini の API キーを入力してください（このブラウザーにだけ保存されます）。", key: "APIキー", model: "モデル", save: "保存", settings: "設定", clear: "キーを削除", first: "この問題を解説して", noImage: "※ 画像は AI に送られません。", failed: "AIの呼び出しに失敗しました：", shared: "共用キー使用中（要ログイン ☁）", cloudOk: "クラウドにも保存しました。別のブラウザーでもログインすれば使えます。", cloudOff: "ログインしていないため、このブラウザーにだけ保存しました（☁ からログインすると他のブラウザーでも使えます）。", cloudErr: "クラウドへの保存に失敗しました（db/schema-settings.sql を実行しましたか？）。このブラウザーには保存済みです。", noStorage: "このブラウザーはキーを保存できません（プライベートモード等）。このページを閉じるまでは使えます。", badKey: "キーに全角文字などが含まれています。AI Studio からコピーし直してください。", network: "（通信エラー：ネットワーク・社内プロキシ・広告ブロッカーが generativelanguage.googleapis.com をブロックしている可能性があります）", lang: "日本語", saved: "保存しました" },
    zh: { ask: "🤖 问 AI", title: "AI 讲解", placeholder: "继续追问（例：为什么 B 不对？）", send: "发送", thinking: "思考中…", needKey: "请输入 Gemini 的 API key（只保存在这个浏览器里）。", key: "API key", model: "模型", save: "保存", settings: "设置", clear: "删除 key", first: "请讲解这道题", noImage: "※ 图片不会发给 AI。", failed: "调用 AI 失败：", shared: "使用共用 key（需登录 ☁）", cloudOk: "已同时保存到云端，其他浏览器登录后即可使用。", cloudOff: "未登录，只保存在这个浏览器（点 ☁ 登录后，其他浏览器也能用）。", cloudErr: "保存到云端失败（是否已执行 db/schema-settings.sql？）。已保存在本浏览器。", noStorage: "这个浏览器无法保存 key（可能是隐私/无痕模式）。关闭页面前仍可使用。", badKey: "key 里有全角字符等非法字符，请从 AI Studio 重新复制。", network: "（网络错误：可能是网络、公司代理或广告拦截器屏蔽了 generativelanguage.googleapis.com）", lang: "中文", saved: "已保存" },
    en: { ask: "🤖 Ask AI", title: "AI explanation", placeholder: "Follow-up (e.g. why is B wrong?)", send: "Send", thinking: "Thinking…", needKey: "Enter your Gemini API key (stored only in this browser).", key: "API key", model: "Model", save: "Save", settings: "Settings", clear: "Remove key", first: "Explain this question", noImage: "Images are not sent to the AI.", failed: "AI request failed: ", shared: "Shared key in use (sign in via ☁)", cloudOk: "Also saved to the cloud; sign in on another browser to use it.", cloudOff: "Not signed in, so the key is stored in this browser only (sign in via ☁ to use it elsewhere).", cloudErr: "Saving to the cloud failed (did you run db/schema-settings.sql?). It is saved in this browser.", noStorage: "This browser cannot store the key (private mode?). It works until you close the page.", badKey: "The key contains invalid characters. Copy it again from AI Studio.", network: " (Network error: a proxy, firewall or ad blocker may be blocking generativelanguage.googleapis.com)", lang: "English", saved: "Saved" }
  };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // If the browser refuses localStorage (private mode, blocked storage), the key is kept in memory until the page is closed.
  let memory = null;
  const load = () => { if (memory) return memory; try { return JSON.parse(localStorage.getItem(STORE) || "{}"); } catch { return {}; } };
  const save = (cfg) => {
    memory = cfg;
    try { localStorage.setItem(STORE, JSON.stringify(cfg)); return localStorage.getItem(STORE) !== null; } catch { return false; }
  };
  // Strips the bank markup ({漢字|かんじ}, <u>, <b>, {img:...}) so the model gets plain text.
  const clean = (value) => String(value ?? "")
    .replace(/\{img:[^}]*\}/g, "[画像]")
    .replace(/\{([^|{}]+)\|[^{}]*\}/g, "$1")
    .replace(/<u>(.*?)<\/u>/g, "「$1」")
    .replace(/<[^>]+>/g, "");
  const proxyUrl = () => (window.CLOUD_CONFIG?.aiProxyUrl || "").trim();
  const history = new Map();
  let notices = "";

  // Signed-in users keep the key in their own Neon row (table user_settings, own rows only), so it follows them to other browsers.
  const cloud = () => window.CloudSync?.enabled ? window.CloudSync : null;
  const cloudReady = async () => {
    const sync = cloud();
    if (!sync) return null;
    if (sync.state.signedIn) return sync;
    try { return (await sync.refreshSession()) ? sync : null; } catch { return null; }
  };
  const cloudPull = async () => {
    try {
      const sync = await cloudReady();
      if (!sync) return "offline";
      const [row] = (await sync.rest("/user_settings?select=ai_key,ai_model")) || [];
      if (row?.ai_key) { const next = { ...load(), key: row.ai_key, model: row.ai_model || load().model }; save(next); return "pulled"; }
      return "none";
    } catch { return "error"; }
  };
  const cloudPush = async (cfg) => {
    try {
      const sync = await cloudReady();
      if (!sync) return "offline";
      await sync.rest("/user_settings?on_conflict=user_id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify([{ ai_key: cfg.key || null, ai_model: cfg.model || null, updated_at: new Date().toISOString() }])
      });
      return "ok";
    } catch { return "error"; }
  };

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  // Streams the answer (alt=sse) so text appears while the model is still writing. Thinking is switched off for speed;
  // if the model rejects that setting (400), the request is repeated once without it.
  let thinkingOk = true;
  const requestOnce = async (cfg, model, contents, onText) => {
    const body = { contents, generationConfig: { maxOutputTokens: 1200, ...(thinkingOk ? { thinkingConfig: { thinkingBudget: 0 } } : {}) } };
    // With a shared-key Worker configured (cloud-config.js aiProxyUrl) the key never reaches the browser; the login token proves who is asking.
    const proxy = proxyUrl();
    let response;
    if (proxy) {
      let jwt;
      try { jwt = await window.CloudSync.token(); } catch (error) { error.status = 401; throw error; }
      response = await fetch(proxy, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` }, body: JSON.stringify({ ...body, model }) });
    } else {
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.key },
        body: JSON.stringify(body)
      });
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const error = new Error(`${response.status} ${data?.error?.message || response.statusText}`);
      error.status = response.status;
      if (response.status === 400 && thinkingOk) { thinkingOk = false; return requestOnce(cfg, model, contents, onText); }
      throw error;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let reply = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        try {
          const chunk = JSON.parse(line.slice(5));
          const piece = chunk?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
          if (piece) { reply += piece; onText?.(reply); }
        } catch { /* ignore a partial line */ }
      }
    }
    if (!reply) throw new Error("empty reply");
    return reply;
  };
  // Busy servers (503) and rate limits (429) are usually temporary: retry twice, then try the lighter fallback model.
  async function callGemini(cfg, contents, onText) {
    const main = (cfg.model || DEFAULT_MODEL).replace(/^models\//, "");
    const models = [main, ...(main === FALLBACK_MODEL ? [] : [FALLBACK_MODEL])];
    let lastError;
    for (const model of models) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try { return await requestOnce(cfg, model, contents, onText); }
        catch (error) {
          lastError = error;
          if (![429, 500, 503].includes(error.status)) throw error;
          if (attempt < 2) await sleep(1500 * (attempt + 1));
        }
      }
    }
    throw lastError;
  }

  function context(info, lang) {
    const letters = "ABCD";
    const lines = [
      `あなたは日本語能力試験（J.TEST・JLPT）の先生です。学習者は中国語話者で、日本語で働いています。回答は${T[lang].lang}で、簡潔に（長くても8行程度）。正解の理由、他の選択肢が違う理由、覚えておくべき文法・語彙のポイントを説明してください。`,
      info.passage ? `【文章】\n${clean(info.passage).slice(0, 3000)}` : "",
      `【問題】${clean(info.prompt)}`,
      `【選択肢】\n${info.options.map((option, index) => `${letters[index] || index + 1}. ${clean(option)}`).join("\n")}`,
      `【正解】${letters[info.answerIndex] || info.answerIndex + 1}`,
      info.selectedIndex == null ? "" : `【学習者の回答】${letters[info.selectedIndex] || info.selectedIndex + 1}`,
      info.explanation ? `【既存の解説】${clean(info.explanation)}` : ""
    ];
    return lines.filter(Boolean).join("\n\n");
  }

  function mount(box, info, language, options = {}) {
    if (!box) return;
    const lang = T[language] ? language : language === "all" ? "ja" : "en";
    const t = T[lang];
    const key = info.uid;
    const render = () => {
      const cfg = load();
      const chat = history.get(key) || [];
      const shared = Boolean(proxyUrl());
      const needKey = !shared && !cfg.key;
      box.innerHTML = `
        <div class="ai-panel">
          <div class="ai-head"><strong>${t.title}</strong>${shared ? `<small class="ai-note">${t.shared}</small>` : `<button class="text-button" data-ai="settings" type="button">${t.settings}</button>`}</div>
          ${needKey ? `<p class="ai-note">${t.needKey}</p>` : ""}
          <div class="ai-settings" ${shared ? "hidden" : needKey ? "" : "hidden"}>
            <label>${t.key}<input type="password" data-ai="key" autocomplete="off" placeholder="AIza..." value=""></label>
            <label>${t.model}<input type="text" data-ai="model" value="${esc(cfg.model || DEFAULT_MODEL)}"></label>
            <div class="ai-actions"><button class="btn btn-secondary btn-small" data-ai="save" type="button">${t.save}</button>${cfg.key ? `<button class="btn btn-quiet btn-small" data-ai="clear" type="button">${t.clear}</button>` : ""}</div>
          </div>
          <div class="ai-notices">${notices}</div>
          <div class="ai-chat">${chat.map((m) => `<div class="ai-msg ai-${m.role}">${esc(m.shown ?? m.parts[0].text)}</div>`).join("")}</div>
          ${needKey ? "" : `<div class="ai-input"><input type="text" data-ai="q" placeholder="${esc(t.placeholder)}"><button class="btn btn-primary btn-small" data-ai="send" type="button">${t.send}</button></div>`}
          <small class="ai-note">${t.noImage}</small>
        </div>`;
      const q = (name) => box.querySelector(`[data-ai="${name}"]`);
      q("settings")?.addEventListener("click", () => { const panel = box.querySelector(".ai-settings"); panel.hidden = !panel.hidden; });
      q("save")?.addEventListener("click", async () => {
        const next = { ...load(), model: q("model").value.trim() || DEFAULT_MODEL };
        const typed = q("key").value.replace(/\s+/g, "");
        if (typed && !/^[\x21-\x7e]+$/.test(typed)) { box.querySelector(".ai-chat").insertAdjacentHTML("beforeend", `<div class="ai-msg ai-error">${esc(t.badKey)}</div>`); return; }
        if (typed) next.key = typed;
        const stored = save(next);
        const pushed = await cloudPush(next);
        const notes = [!stored ? ["ai-error", t.noStorage] : null, ["ai-note-msg", pushed === "ok" ? t.cloudOk : pushed === "offline" ? t.cloudOff : t.cloudErr]].filter(Boolean);
        notices = notes.map(([cls, msg]) => `<div class="ai-msg ${cls === "ai-error" || pushed === "error" ? "ai-error" : "ai-model"}">${esc(msg)}</div>`).join("");
        render();
      });
      q("clear")?.addEventListener("click", async () => { const next = load(); delete next.key; save(next); await cloudPush(next); render(); });
      const send = async (userText) => {
        const cfg2 = load();
        const messages = history.get(key) || [];
        const isFirst = !messages.length;
        messages.push({ role: "user", parts: [{ text: isFirst ? `${context(info, lang)}\n\n【依頼】${userText}` : userText }], shown: userText });
        history.set(key, messages);
        render();
        box.querySelector(".ai-chat").insertAdjacentHTML("beforeend", `<div class="ai-msg ai-model">${t.thinking}</div>`);
        try {
          const live = box.querySelector(".ai-chat .ai-model:last-child");
          const reply = await callGemini(cfg2, messages.map((m) => ({ role: m.role, parts: m.parts })), (partial) => { if (live) live.textContent = partial; });
          messages.push({ role: "model", parts: [{ text: reply }], shown: reply });
        } catch (error) {
          messages.pop();
          history.set(key, messages);
          render();
          box.querySelector(".ai-chat").insertAdjacentHTML("beforeend", `<div class="ai-msg ai-error">${esc(t.failed + String(error.message).replace(cfg2.key || "\u0000", "[REDACTED]") + (error.status ? "" : t.network))}</div>`);
          return;
        }
        render();
      };
      q("send")?.addEventListener("click", () => { const value = q("q").value.trim(); if (value) send(value); });
      q("q")?.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); q("send").click(); } });
      if (!needKey && !chat.length && options.autoAsk && !box.dataset.autostart) { box.dataset.autostart = "1"; send(t.first); }
    };
    if (proxyUrl() || load().key) render();
    else { box.innerHTML = `<p class="ai-note">…</p>`; cloudPull().then(() => render()); }
  }

  window.AiHelper = { mount, hasKey: () => Boolean(load().key), T };
})();
