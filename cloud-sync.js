// Cloud sync for study progress (Neon Auth + Neon Data API). Works without any build step.
// Local storage stays the source the app reads; every change is also pushed to the cloud, and a pull merges newer cloud data.
// Conflict rule: last write wins per (profile, bank, part). Deleting a bank or profile locally does not delete its cloud copy.
(() => {
  const DATA_KEY = "ccarf-data";
  const META_KEY = "ccarf-sync-meta";
  const BACKUP_KEY = "ccarf-data-prepull-backup";
  const TABLE = "user_progress";
  const SEP = "\u0001";

  function createCloudSync(env) {
    const { storage, fetchImpl, now = () => Date.now(), setTimer = setTimeout, clearTimer = clearTimeout } = env;
    const cfg = () => env.config() || {};
    const trim = (url) => String(url || "").replace(/\/+$/, "");
    const enabled = () => Boolean(cfg().authUrl && cfg().dataApiUrl);
    const listeners = new Set();
    const state = { signedIn: false, email: "", syncing: false, lastSync: null, error: "" };
    let jwt = null;
    let jwtExp = 0;
    let jwtSub = "";
    let timer = null;

    const emit = () => listeners.forEach((fn) => { try { fn({ enabled: enabled(), ...state }); } catch {} });
    const fail = (message) => { state.error = message; emit(); return new Error(message); };
    const readJson = (key, fallback) => { try { const v = JSON.parse(storage.getItem(key) || "null"); return v && typeof v === "object" ? v : fallback; } catch { return fallback; } };
    const readData = () => readJson(DATA_KEY, {});
    const readMeta = () => { const m = readJson(META_KEY, {}); return { ts: m.ts || {}, dirty: Array.isArray(m.dirty) ? m.dirty : [] }; };
    const writeMeta = (meta) => storage.setItem(META_KEY, JSON.stringify(meta));
    const keyOf = (profile, bank, part) => [profile, bank, part].join(SEP);
    const splitKey = (key) => key.split(SEP);

    const jwtPayload = (token) => {
      try { return JSON.parse(decodeURIComponent(escape(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))))) || {}; } catch { return {}; }
    };

    async function authFetch(path, init = {}) {
      return fetchImpl(trim(cfg().authUrl) + path, {
        credentials: "include",
        ...init,
        headers: { "Content-Type": "application/json", ...(init.headers || {}) }
      });
    }

    async function refreshSession() {
      if (!enabled()) return false;
      let res;
      try { res = await authFetch("/get-session"); } catch { throw fail("ネットワークに接続できません。/ 无法连接网络。"); }
      if (!res.ok) { state.signedIn = false; jwt = null; emit(); return false; }
      const body = await res.json().catch(() => null);
      const token = res.headers.get("set-auth-jwt");
      if (!body?.user) { state.signedIn = false; state.email = ""; jwt = null; emit(); return false; }
      if (!token) throw fail("ログインはできましたがトークンを取得できません。Neon Auth の許可オリジン設定を確認してください。/ 已登录但拿不到令牌，请检查 Neon Auth 的允许来源设置。");
      jwt = token;
      const payload = jwtPayload(token);
      jwtExp = payload.exp ? payload.exp * 1000 : 0;
      jwtSub = String(payload.sub || "");
      state.signedIn = true;
      state.email = body.user.email || "";
      state.error = "";
      emit();
      return true;
    }

    async function token() {
      if (!jwt || (jwtExp && jwtExp - 60000 < now())) {
        if (!(await refreshSession())) throw fail("ログインしてください。/ 请先登录。");
      }
      return jwt;
    }

    async function credentialsCall(path, payload) {
      if (!enabled()) throw fail("cloud-config.js に URL が設定されていません。/ 尚未在 cloud-config.js 填写地址。");
      let res;
      try { res = await authFetch(path, { method: "POST", body: JSON.stringify(payload) }); } catch { throw fail("ネットワークに接続できません。/ 无法连接网络。"); }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw fail(body.message || `認証に失敗しました (${res.status})。/ 认证失败 (${res.status})。`);
      }
      return refreshSession();
    }
    const signUp = (email, password, name) => credentialsCall("/sign-up/email", { email, password, name: name || String(email).split("@")[0] || "User" });
    const signIn = (email, password) => credentialsCall("/sign-in/email", { email, password });
    async function signOut() {
      try { await authFetch("/sign-out", { method: "POST", body: "{}" }); } catch {}
      jwt = null; state.signedIn = false; state.email = "";
      emit();
    }

    async function dataFetch(query, init = {}) {
      const bearer = await token();
      let res;
      try {
        res = await fetchImpl(`${trim(cfg().dataApiUrl)}/${TABLE}${query}`, {
          ...init,
          headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json", ...(init.headers || {}) }
        });
      } catch { throw fail("ネットワークに接続できません。/ 无法连接网络。"); }
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        let detail = "";
        try { const body = JSON.parse(text); detail = body.message || body.hint || body.code || ""; } catch { detail = text.slice(0, 160); }
        throw fail(`同期に失敗しました (${res.status})${detail ? `: ${detail}` : ""}。/ 同步失败 (${res.status})${detail ? `: ${detail}` : ""}。`);
      }
      return res;
    }

    // Generic Data API call (tables and rpc functions other than user_progress). Returns parsed JSON, or null for an empty body.
    async function rest(path, init = {}) {
      const bearer = await token();
      let res;
      try {
        res = await fetchImpl(`${trim(cfg().dataApiUrl)}${path}`, { ...init, headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json", ...(init.headers || {}) } });
      } catch { throw fail("ネットワークに接続できません。/ 无法连接网络。"); }
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        let detail = "";
        try { const body = JSON.parse(text); detail = body.message || body.hint || body.code || ""; } catch { detail = text.slice(0, 160); }
        throw fail(`クラウド操作に失敗しました (${res.status})${detail ? `: ${detail}` : ""}。/ 云端操作失败 (${res.status})${detail ? `: ${detail}` : ""}。`);
      }
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    }

    // Called by the app after every local write.
    function noteWrite(profile, bank, part) {
      if (!enabled()) return;
      const meta = readMeta();
      const key = keyOf(profile, bank, part);
      meta.ts[key] = now();
      if (!meta.dirty.includes(key)) meta.dirty.push(key);
      writeMeta(meta);
      if (state.signedIn) {
        clearTimer(timer);
        timer = setTimer(() => { flush().catch(() => {}); }, 2000);
      }
    }

    async function flush() {
      const meta = readMeta();
      if (!meta.dirty.length) return 0;
      await token();
      const data = readData();
      const sent = meta.dirty.slice();
      const rows = sent.map((key) => {
        const [profile, bank, part] = splitKey(key);
        return { user_id: jwtSub, profile_id: profile, bank_id: bank, part, value: data[profile]?.[bank]?.[part] ?? null, updated_at: new Date(meta.ts[key] || now()).toISOString() };
      });
      await dataFetch("?on_conflict=user_id,profile_id,bank_id,part", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) });
      const after = readMeta();
      // Keep keys that were written again while the request was in flight.
      after.dirty = after.dirty.filter((key) => !sent.includes(key) || (after.ts[key] || 0) > (meta.ts[key] || 0));
      writeMeta(after);
      return rows.length;
    }

    async function sync() {
      if (!enabled()) throw fail("cloud-config.js に URL が設定されていません。/ 尚未在 cloud-config.js 填写地址。");
      if (state.syncing) return null;
      state.syncing = true; state.error = ""; emit();
      try {
        const res = await dataFetch("?select=profile_id,bank_id,part,value,updated_at");
        const remote = await res.json();
        const data = readData();
        const meta = readMeta();
        const remoteKeys = new Set();
        let pulled = 0;
        let backedUp = false;
        remote.forEach((row) => {
          const key = keyOf(row.profile_id, row.bank_id, row.part);
          remoteKeys.add(key);
          const remoteTs = Date.parse(row.updated_at) || 0;
          if (remoteTs <= (meta.ts[key] || 0)) return;
          const hadLocal = data[row.profile_id]?.[row.bank_id]?.[row.part] != null;
          // Local data that was never synced (or has unsent edits) is about to be replaced: keep one copy.
          if (hadLocal && (!(key in meta.ts) || meta.dirty.includes(key)) && !backedUp) { storage.setItem(BACKUP_KEY, JSON.stringify(data)); backedUp = true; }
          data[row.profile_id] ??= {};
          data[row.profile_id][row.bank_id] ??= {};
          if (row.value == null) delete data[row.profile_id][row.bank_id][row.part];
          else data[row.profile_id][row.bank_id][row.part] = row.value;
          meta.ts[key] = remoteTs;
          meta.dirty = meta.dirty.filter((item) => item !== key);
          pulled += 1;
        });
        // Local data the cloud has never seen is uploaded.
        Object.entries(data).forEach(([profile, banks]) => Object.entries(banks || {}).forEach(([bank, parts]) => Object.keys(parts || {}).forEach((part) => {
          const key = keyOf(profile, bank, part);
          if (!remoteKeys.has(key) && !meta.dirty.includes(key)) { meta.dirty.push(key); meta.ts[key] = meta.ts[key] || now(); }
        })));
        storage.setItem(DATA_KEY, JSON.stringify(data));
        writeMeta(meta);
        const pushed = await flush();
        state.lastSync = now(); state.error = "";
        return { pulled, pushed };
      } finally {
        state.syncing = false; emit();
      }
    }

    return { enabled, state, signUp, signIn, signOut, refreshSession, rest, token, noteWrite, flush, sync, onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { createCloudSync };
  if (typeof window !== "undefined") {
    window.CloudSync = createCloudSync({ storage: window.localStorage, fetchImpl: (...args) => window.fetch(...args), config: () => window.CLOUD_CONFIG });
  }
})();
