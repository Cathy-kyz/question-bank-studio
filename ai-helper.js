// "問AI": asks Gemini about the current question. The API key stays in this browser's localStorage only
// (key "ccarf-ai"); it is never part of the synced progress data and never leaves the browser except in the request to Google.
(() => {
  const STORE = "ccarf-ai";
  const DEFAULT_MODEL = "gemini-flash-latest";
  const FALLBACK_MODEL = "gemini-flash-lite-latest";
  const T = {
    ja: { ask: "🤖 AIに質問", title: "AIの解説", placeholder: "続けて質問（例：なぜBは違う？）", send: "送信", thinking: "考え中…", needKey: "Gemini の API キーを入力してください（このブラウザーにだけ保存されます）。", key: "APIキー", model: "モデル", save: "保存", settings: "設定", clear: "キーを削除", first: "この問題を解説して", noImage: "※ 画像は AI に送られません。", failed: "AIの呼び出しに失敗しました：", noStorage: "このブラウザーはキーを保存できません（プライベートモード等）。このページを閉じるまでは使えます。", badKey: "キーに全角文字などが含まれています。AI Studio からコピーし直してください。", network: "（通信エラー：ネットワーク・社内プロキシ・広告ブロッカーが generativelanguage.googleapis.com をブロックしている可能性があります）", lang: "日本語", saved: "保存しました" },
    zh: { ask: "🤖 问 AI", title: "AI 讲解", placeholder: "继续追问（例：为什么 B 不对？）", send: "发送", thinking: "思考中…", needKey: "请输入 Gemini 的 API key（只保存在这个浏览器里）。", key: "API key", model: "模型", save: "保存", settings: "设置", clear: "删除 key", first: "请讲解这道题", noImage: "※ 图片不会发给 AI。", failed: "调用 AI 失败：", noStorage: "这个浏览器无法保存 key（可能是隐私/无痕模式）。关闭页面前仍可使用。", badKey: "key 里有全角字符等非法字符，请从 AI Studio 重新复制。", network: "（网络错误：可能是网络、公司代理或广告拦截器屏蔽了 generativelanguage.googleapis.com）", lang: "中文", saved: "已保存" },
    en: { ask: "🤖 Ask AI", title: "AI explanation", placeholder: "Follow-up (e.g. why is B wrong?)", send: "Send", thinking: "Thinking…", needKey: "Enter your Gemini API key (stored only in this browser).", key: "API key", model: "Model", save: "Save", settings: "Settings", clear: "Remove key", first: "Explain this question", noImage: "Images are not sent to the AI.", failed: "AI request failed: ", noStorage: "This browser cannot store the key (private mode?). It works until you close the page.", badKey: "The key contains invalid characters. Copy it again from AI Studio.", network: " (Network error: a proxy, firewall or ad blocker may be blocking generativelanguage.googleapis.com)", lang: "English", saved: "Saved" }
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
  const history = new Map();

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const requestOnce = async (cfg, model, contents) => {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.key },
      body: JSON.stringify({ contents })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(`${response.status} ${data?.error?.message || response.statusText}`); error.status = response.status; throw error; }
    const reply = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
    if (!reply) throw new Error(data?.promptFeedback?.blockReason || "empty reply");
    return reply;
  };
  // Busy servers (503) and rate limits (429) are usually temporary: retry twice, then try the lighter fallback model.
  async function callGemini(cfg, contents) {
    const main = (cfg.model || DEFAULT_MODEL).replace(/^models\//, "");
    const models = [main, ...(main === FALLBACK_MODEL ? [] : [FALLBACK_MODEL])];
    let lastError;
    for (const model of models) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try { return await requestOnce(cfg, model, contents); }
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
      `あなたは日本語能力試験（J.TEST・JLPT）の先生です。学習者は中国語話者で、日本語で働いています。回答は${T[lang].lang}で、簡潔に（長くても10行程度）。正解の理由、他の選択肢が違う理由、覚えておくべき文法・語彙のポイントを説明してください。`,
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
      const needKey = !cfg.key;
      box.innerHTML = `
        <div class="ai-panel">
          <div class="ai-head"><strong>${t.title}</strong><button class="text-button" data-ai="settings" type="button">${t.settings}</button></div>
          ${needKey ? `<p class="ai-note">${t.needKey}</p>` : ""}
          <div class="ai-settings" ${needKey ? "" : "hidden"}>
            <label>${t.key}<input type="password" data-ai="key" autocomplete="off" placeholder="AIza..." value=""></label>
            <label>${t.model}<input type="text" data-ai="model" value="${esc(cfg.model || DEFAULT_MODEL)}"></label>
            <div class="ai-actions"><button class="btn btn-secondary btn-small" data-ai="save" type="button">${t.save}</button>${cfg.key ? `<button class="btn btn-quiet btn-small" data-ai="clear" type="button">${t.clear}</button>` : ""}</div>
          </div>
          <div class="ai-chat">${chat.map((m) => `<div class="ai-msg ai-${m.role}">${esc(m.shown ?? m.parts[0].text)}</div>`).join("")}</div>
          ${needKey ? "" : `<div class="ai-input"><input type="text" data-ai="q" placeholder="${esc(t.placeholder)}"><button class="btn btn-primary btn-small" data-ai="send" type="button">${t.send}</button></div>`}
          <small class="ai-note">${t.noImage}</small>
        </div>`;
      const q = (name) => box.querySelector(`[data-ai="${name}"]`);
      q("settings").addEventListener("click", () => { const panel = box.querySelector(".ai-settings"); panel.hidden = !panel.hidden; });
      q("save")?.addEventListener("click", () => {
        const next = { ...load(), model: q("model").value.trim() || DEFAULT_MODEL };
        const typed = q("key").value.replace(/\s+/g, "");
        if (typed && !/^[\x21-\x7e]+$/.test(typed)) { box.querySelector(".ai-chat").insertAdjacentHTML("beforeend", `<div class="ai-msg ai-error">${esc(t.badKey)}</div>`); return; }
        if (typed) next.key = typed;
        const stored = save(next);
        render();
        if (!stored) box.querySelector(".ai-chat").insertAdjacentHTML("beforeend", `<div class="ai-msg ai-error">${esc(t.noStorage)}</div>`);
      });
      q("clear")?.addEventListener("click", () => { const next = load(); delete next.key; save(next); render(); });
      const send = async (userText) => {
        const cfg2 = load();
        const messages = history.get(key) || [];
        const isFirst = !messages.length;
        messages.push({ role: "user", parts: [{ text: isFirst ? `${context(info, lang)}\n\n【依頼】${userText}` : userText }], shown: userText });
        history.set(key, messages);
        render();
        box.querySelector(".ai-chat").insertAdjacentHTML("beforeend", `<div class="ai-msg ai-model">${t.thinking}</div>`);
        try {
          const reply = await callGemini(cfg2, messages.map((m) => ({ role: m.role, parts: m.parts })));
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
    render();
  }

  window.AiHelper = { mount, hasKey: () => Boolean(load().key), T };
})();
