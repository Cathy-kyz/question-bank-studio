// Run: node tests/cloud-sync.test.js   (needs Node 18+; uses an in-memory fake of Neon Auth + Data API)
const assert = require("node:assert/strict");
const { createCloudSync } = require("../cloud-sync.js");

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
const makeJwt = (sub, expMs) => `${b64({ alg: "none" })}.${b64({ sub, exp: Math.floor(expMs / 1000) })}.sig`;

function fakeServer(clock) {
  const users = { "cathy@example.com": "pw-correct", "friend@example.com": "pw-friend" };
  const tables = new Map(); // sub -> Map(key -> row)
  const banks = new Map(); const invites = new Map();
  const log = { getSession: 0, upserts: 0 };
  const sessions = new WeakMap(); // device -> email
  const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
  const subOf = (email) => `u:${email}`;
  const handler = (device) => async (url, init = {}) => {
    const u = new URL(url);
    if (u.pathname.endsWith("/sign-in/email")) {
      const { email, password } = JSON.parse(init.body);
      if (users[email] !== password) return json({ message: "Invalid email or password" }, 401);
      sessions.set(device, email); return json({ ok: true });
    }
    if (u.pathname.endsWith("/sign-out")) { sessions.delete(device); return json({ ok: true }); }
    if (u.pathname.endsWith("/get-session")) {
      log.getSession += 1;
      const email = sessions.get(device);
      if (!email) return json(null);
      return json({ user: { email }, session: {} }, 200, { "set-auth-jwt": makeJwt(subOf(email), clock.now() + 15 * 60000) });
    }
    if (u.pathname.endsWith("/user_progress")) {
      const bearer = (init.headers.Authorization || "").replace("Bearer ", "");
      const sub = JSON.parse(Buffer.from(bearer.split(".")[1] || "", "base64url").toString() || "{}").sub;
      if (!sub) return json({ message: "JWT required" }, 401);
      const rows = tables.get(sub) || tables.set(sub, new Map()).get(sub);
      if ((init.method || "GET") === "POST") {
        log.upserts += 1;
        assert.equal(u.searchParams.get("on_conflict"), "user_id,profile_id,bank_id,part");
        JSON.parse(init.body).forEach((r) => { assert.equal(r.user_id, sub, "rows must carry the signed-in user id"); rows.set([r.profile_id, r.bank_id, r.part].join("|"), r); });
        return new Response(null, { status: 201 });
      }
      return json([...rows.values()]);
    }
    const subFrom = () => { const b = (init.headers?.Authorization || "").replace("Bearer ", ""); return JSON.parse(Buffer.from(b.split(".")[1] || "", "base64url").toString() || "{}").sub; };
    if (/\/(user_banks|bank_invites|rpc\/redeem_invite)$/.test(u.pathname)) {
      const sub = subFrom();
      if (!sub) return json({ message: "JWT required" }, 401);
      const method = init.method || "GET";
      if (u.pathname.endsWith("/user_banks")) {
        if (method === "POST") { JSON.parse(init.body).forEach((r) => banks.set(`${sub}|${r.bank_key}`, { ...r, user_id: sub })); return new Response(null, { status: 201 }); }
        return json([...banks.values()].filter((r) => r.user_id === sub));
      }
      if (u.pathname.endsWith("/bank_invites")) {
        if (method === "POST") { JSON.parse(init.body).forEach((r) => { const code = `code${invites.size + 1}`; invites.set(code, { code, owner_id: sub, topic: r.topic, revoked: false }); }); return new Response(null, { status: 201 }); }
        if (method === "PATCH") { const code = u.searchParams.get("code").replace("eq.", ""); const row = invites.get(code); if (row && row.owner_id === sub) row.revoked = true; return new Response(null, { status: 204 }); }
        return json([...invites.values()].filter((r) => r.owner_id === sub && !r.revoked));
      }
      const row = invites.get(JSON.parse(init.body).p_code);
      const found = row && !row.revoked ? [...banks.values()].filter((b) => b.user_id === row.owner_id && b.topic === row.topic) : [];
      return json(found.map((b) => ({ bank_key: b.bank_key, name: b.name, type: b.type, topic: b.topic, data: b.data })));
    }
    return json({ message: "not found" }, 404);
  };
  return { handler, log, tables };
}

function device(server, clock, config) {
  const mem = new Map();
  const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const id = {};
  const timers = [];
  const sync = createCloudSync({ storage, fetchImpl: server.handler(id), config: () => config, now: () => clock.now(), setTimer: (fn) => { timers.push(fn); return timers.length; }, clearTimer: () => {} });
  const data = () => JSON.parse(storage.getItem("ccarf-data") || "{}");
  const write = (profile, bank, part, value) => {
    const d = data(); d[profile] ??= {}; d[profile][bank] ??= {};
    if (value == null) delete d[profile][bank][part]; else d[profile][bank][part] = value;
    storage.setItem("ccarf-data", JSON.stringify(d));
    sync.noteWrite(profile, bank, part);
  };
  return { sync, storage, data, write, timers };
}

(async () => {
  const clock = { t: Date.parse("2027-01-10T00:00:00Z"), now() { this.t += 1000; return this.t; } };
  const server = fakeServer(clock);
  const config = { authUrl: "https://auth.test/neondb/auth", dataApiUrl: "https://api.test/neondb/rest/v1" };
  const A = device(server, clock, config);
  const B = device(server, clock, config);
  const off = device(server, clock, { authUrl: "", dataApiUrl: "" });

  // disabled config does nothing and does not record dirty keys
  off.write("default", "n2-1", "wrongBook", { q1: { mistakes: 1 } });
  assert.equal(off.storage.getItem("ccarf-sync-meta"), null);

  // wrong password
  await assert.rejects(() => A.sync.signIn("cathy@example.com", "bad"), /Invalid email or password/);
  assert.equal(A.sync.state.signedIn, false);

  // device B writes offline first (older), then A uploads (newer)
  B.write("default", "bank1", "wrongBook", { q9: { mistakes: 1 } });
  clock.t += 60000;

  // device A: sign in, upload local-only data
  A.write("default", "bank1", "wrongBook", { q1: { mistakes: 2, correctCount: 0 } });
  A.write("default", "bank1", "stats", { bestExam: 700 });
  await A.sync.signIn("cathy@example.com", "pw-correct");
  assert.equal(A.sync.state.signedIn, true);
  const r1 = await A.sync.sync();
  assert.deepEqual(r1, { pulled: 0, pushed: 2 });

  // device B: has unsynced local data for the same key, then syncs -> cloud wins, local is backed up
  clock.t += 60000;
  await B.sync.signIn("cathy@example.com", "pw-correct");
  const r2 = await B.sync.sync();
  assert.equal(r2.pulled >= 1, true);
  assert.deepEqual(B.data().default.bank1.stats, { bestExam: 700 });
  assert.ok(B.storage.getItem("ccarf-data-prepull-backup"), "unsynced local data must be backed up before being replaced");

  // B edits later, flushes; A pulls the newer value
  B.write("default", "bank1", "wrongBook", { q1: { mistakes: 3, correctCount: 1 } });
  await B.sync.flush();
  await A.sync.sync();
  assert.deepEqual(A.data().default.bank1.wrongBook, { q1: { mistakes: 3, correctCount: 1 } });

  // deletion propagates
  B.write("default", "bank1", "stats", null);
  await B.sync.flush();
  await A.sync.sync();
  assert.equal(A.data().default.bank1.stats, undefined);

  // a debounced timer is scheduled when signed in
  const before = B.timers.length;
  B.write("default", "bank1", "favorites", { q2: { addedAt: 1 } });
  assert.equal(B.timers.length, before + 1);
  await B.timers[B.timers.length - 1]();
  await new Promise((r) => setImmediate(r));
  await A.sync.sync();
  assert.deepEqual(A.data().default.bank1.favorites, { q2: { addedAt: 1 } });

  // JWT near expiry -> session is refreshed automatically
  const calls = server.log.getSession;
  clock.t += 20 * 60000;
  await A.sync.sync();
  assert.ok(server.log.getSession > calls, "expired JWT should trigger get-session");

  // another account cannot see these rows
  const C = device(server, clock, config);
  await C.sync.signIn("friend@example.com", "pw-friend");
  const r3 = await C.sync.sync();
  assert.deepEqual(r3, { pulled: 0, pushed: 0 });
  assert.deepEqual(C.data(), {});

  // bank upload + invite code sharing (rest helper)
  const rawBank = { type: "jtest", name: "J.TEST 第999回", sections: [] };
  await A.sync.signIn("cathy@example.com", "pw-correct");
  await A.sync.rest("/user_banks?on_conflict=user_id,bank_key", { method: "POST", body: JSON.stringify([{ bank_key: "j-test-999", name: rawBank.name, type: "jtest", topic: "jtest", data: rawBank }, { bank_key: "j-test-998", name: "J.TEST 第998回", type: "jtest", topic: "jtest", data: rawBank }, { bank_key: "n2-x", name: "N2 x", type: "jlpt-n2", topic: "jlpt-n2", data: rawBank }]) });
  assert.equal((await A.sync.rest("/user_banks?select=bank_key")).length, 3);
  await A.sync.rest("/bank_invites", { method: "POST", body: JSON.stringify([{ topic: "jtest" }]) });
  const [invite] = await A.sync.rest("/bank_invites?select=code");
  await C.sync.signIn("friend@example.com", "pw-friend");
  assert.equal((await C.sync.rest("/user_banks?select=bank_key")).length, 0, "friend cannot list the owner's banks");
  const got = await C.sync.rest("/rpc/redeem_invite", { method: "POST", body: JSON.stringify({ p_code: invite.code }) });
  assert.equal(got.length, 2, "the invite covers every bank of the topic and nothing else");
  assert.ok(got.every((b) => b.topic === "jtest"));
  assert.deepEqual(got[0].data, rawBank);
  assert.deepEqual(await C.sync.rest("/rpc/redeem_invite", { method: "POST", body: JSON.stringify({ p_code: "wrong" }) }), []);
  await A.sync.rest(`/bank_invites?code=eq.${invite.code}`, { method: "PATCH", body: JSON.stringify({ revoked: true }) });
  assert.deepEqual(await C.sync.rest("/rpc/redeem_invite", { method: "POST", body: JSON.stringify({ p_code: invite.code }) }), [], "revoked code stops working");

  // signed out -> sync asks for login
  await A.sync.signOut();
  await assert.rejects(() => A.sync.sync(), /ログイン/);
  console.log("cloud-sync: all checks passed");
})().catch((error) => { console.error(error); process.exit(1); });
