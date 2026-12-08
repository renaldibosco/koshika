(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc, CFG = K.cfg;
  var sb = null, libP = null;
  var A = K.account = { user: null };
  var ICON = { sequence: "🧪", nuccore: "🧬", protein: "🔷", gene: "🦠", paper: "📄", blast: "🎯", structure: "🧊", primer: "🧬" };

  function enabled() { return !!(CFG.supabaseUrl && CFG.supabaseAnonKey); }
  function lib() {
    if (window.supabase) return Promise.resolve();
    if (!libP) libP = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "vendor/supabase.js"; s.onload = ok; s.onerror = function () { no(new Error("login library failed to load")); }; document.head.appendChild(s); });
    return libP;
  }
  function client() {
    if (sb) return Promise.resolve(sb);
    return lib().then(function () { sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey); sb.auth.onAuthStateChange(function (_e, s) { setUser(s && s.user); }); return sb; });
  }
  function setUser(u) {
    A.user = u || null;
    $("userPill").textContent = u ? "👤 " + (u.email || "Account").split("@")[0] : "👤 Sign in";
    if (!$("acAuth").closest("section").classList.contains("hidden")) render();
  }
  A.list = function () { return client().then(function (c) { return c.from("saved_items").select("*").order("created_at", { ascending: false }).limit(200); }).then(function (r) { if (r.error) throw r.error; return r.data; }); };
  A.add = function (kind, title, data) { return client().then(function (c) { return c.from("saved_items").insert({ user_id: A.user.id, kind: kind, title: title, data: data }); }).then(function (r) { if (r.error) throw r.error; }); };
  A.remove = function (id) { return client().then(function (c) { return c.from("saved_items").delete().eq("id", id); }).then(function (r) { if (r.error) throw r.error; }); };

  function authCard() {
    if (!enabled()) return '<h3>Accounts are not switched on yet</h3><p>Koshika keeps your saved items <b>on this device</b> for now. To turn on sign-in, the site owner adds a free Supabase project (see <span class="mono">README.md</span>).</p>';
    if (A.user) return '<h3>Signed in</h3><dl class="kv"><dt>Email</dt><dd>' + esc(A.user.email) + '</dd><dt>Since</dt><dd>' + esc((A.user.created_at || "").slice(0, 10)) + '</dd></dl><div class="row" style="margin-top:16px"><button class="btn line" id="acOut">Sign out</button></div>' + (K.store.get("saved", []).length ? '<p class="note" style="margin-top:14px">You also have items saved on this device.</p><button class="btn sm alt" id="acMove">Move them to my account</button>' : "");
    return '<h3>Sign in or create an account</h3><label class="l" for="acEmail">Email</label><input class="in" id="acEmail" type="email" autocomplete="email" placeholder="you@college.ac.in"><label class="l" for="acPass" style="margin-top:12px">Password</label><input class="in" id="acPass" type="password" autocomplete="current-password" placeholder="At least 8 characters"><div class="row" style="margin-top:16px"><button class="btn" id="acIn">Sign in</button><button class="btn alt" id="acUp">Create account</button></div><p class="note" id="acMsg" style="margin-top:12px"></p>';
  }
  function render() {
    $("acAuth").innerHTML = authCard();
    var msg = function (t) { if ($("acMsg")) $("acMsg").textContent = t; };
    var friendly = function (m) {
      m = m || "";
      if (/after \d+ seconds|rate limit/i.test(m)) return "Please wait a minute before trying again.";
      if (/invalid login credentials/i.test(m)) return "Wrong email or password. If you just signed up, confirm the email first.";
      if (/email not confirmed/i.test(m)) return "Confirm your email first: open the link Supabase sent you, then tap Sign in.";
      if (/already registered/i.test(m)) return "This email already has an account. Tap Sign in.";
      return m;
    };
    if ($("acIn")) $("acIn").onclick = function () { msg("Signing in…"); client().then(function (c) { return c.auth.signInWithPassword({ email: $("acEmail").value.trim(), password: $("acPass").value }); }).then(function (r) { msg(r.error ? friendly(r.error.message) : ""); }).catch(function (e) { msg(friendly(e.message)); }); };
    if ($("acUp")) $("acUp").onclick = function () { var p = $("acPass").value; if (p.length < 8) return msg("Use at least 8 characters."); msg("Creating account…"); client().then(function (c) { return c.auth.signUp({ email: $("acEmail").value.trim(), password: p, options: { emailRedirectTo: location.origin + location.pathname } }); }).then(function (r) { if (r.error) return msg(friendly(r.error.message)); if (r.data && r.data.user && r.data.user.identities && r.data.user.identities.length === 0) return msg("This email already has an account. Tap Sign in."); msg(r.data && r.data.session ? "" : "Check your email to confirm your account, then tap Sign in."); }).catch(function (e) { msg(friendly(e.message)); }); };
    if ($("acOut")) $("acOut").onclick = function () { client().then(function (c) { return c.auth.signOut(); }); };
    if ($("acMove")) $("acMove").onclick = function () { var local = K.store.get("saved", []); Promise.all(local.map(function (x) { return A.add(x.kind, x.title, x.data); })).then(function () { K.store.set("saved", []); K.toast("Moved " + local.length + " items"); render(); }).catch(function (e) { K.toast(e.message); }); };
    list();
  }
  function list() {
    $("acList").innerHTML = '<span class="spin"></span>';
    K.saved.list().then(function (items) {
      if (!items.length) { $("acList").innerHTML = '<div class="empty"><span class="big">💾</span>Nothing saved yet. Use the 💾 Save buttons on any bench.</div>'; return; }
      $("acList").innerHTML = items.map(function (x) {
        return '<div class="res"><h4>' + (ICON[x.kind] || "📌") + " " + esc(x.title) + '</h4><div class="meta">' + esc(x.kind) + " · " + esc((x.created_at || "").slice(0, 10)) + '</div><div class="row">' + open(x) + '<button class="btn sm line" data-del="' + esc(x.id) + '">Delete</button></div></div>';
      }).join("");
      $("acList").querySelectorAll("[data-del]").forEach(function (b) { b.onclick = function () { K.saved.remove(b.dataset.del).then(list); }; });
      $("acList").querySelectorAll("[data-fa]").forEach(function (b) { b.onclick = function () { var it = items.filter(function (x) { return String(x.id) === b.dataset.fa; })[0]; K.handoff("workbench", { seq: it.data.fasta }); }; });
    }).catch(function (e) { K.error($("acList"), "Could not load saved items (" + e.message + ")."); });
  }
  function open(x) {
    var d = x.data || {};
    if (d.fasta) return '<button class="btn sm alt" data-fa="' + esc(x.id) + '">Open in Workbench</button>';
    if (d.geneId) return '<a class="btn sm alt" href="#/wiki/' + esc(d.geneId) + '">Open gene page</a>';
    if (d.pdb) return '<a class="btn sm alt" target="_blank" rel="noopener" href="https://www.rcsb.org/structure/' + esc(d.pdb) + '">Open ' + esc(d.pdb) + " ↗</a>";
    if (d.db && d.id) return '<a class="btn sm alt" target="_blank" rel="noopener" href="https://' + (d.db === "pubmed" ? "pubmed.ncbi.nlm.nih.gov/" + esc(d.id) + "/" : "www.ncbi.nlm.nih.gov/" + esc(d.db) + "/" + esc(d.accession || d.id)) + '">Open ↗</a>';
    if (d.doi) return '<a class="btn sm alt" target="_blank" rel="noopener" href="https://doi.org/' + esc(d.doi) + '">Open ↗</a>';
    if (d.rid) return '<span class="note">Top hit: ' + esc((d.top && d.top[0] && d.top[0].title || "").slice(0, 60)) + "</span>";
    return "";
  }
  K.views.account = {
    init: function () { if (enabled()) client().then(function (c) { return c.auth.getSession(); }).then(function (r) { setUser(r.data.session && r.data.session.user); }).catch(function () {}); },
    show: render
  };
})();
