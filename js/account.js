(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc, CFG = K.cfg;
  var sb = null, libP = null;
  // true when Supabase has a saved session on this device, so the library is worth loading
  function hasSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("sb-") === 0 && localStorage.getItem(k)) return true;
      }
    } catch (e) {}
    return false;
  }
  var A = K.account = { user: null };
  var ICON = { sequence: "workbench", nuccore: "helix", protein: "protein", gene: "wiki", paper: "file", blast: "blast", structure: "structure", primer: "primer", gel: "gel", plasmid: "plasmid", stats: "stats", align: "align", sanger: "sanger", assay: "assay" };

  function enabled() { return !!(CFG.supabaseUrl && CFG.supabaseAnonKey); }
  function lib() {
    if (window.supabase) return Promise.resolve();
    if (!libP) libP = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "vendor/supabase.js"; s.onload = ok; s.onerror = function () { no(new Error("login library failed to load")); }; document.head.appendChild(s); });
    return libP;
  }
  function client() {
    if (sb) return Promise.resolve(sb);
    return lib().then(function () { sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey); sb.auth.onAuthStateChange(function (ev, s) { if (ev === "PASSWORD_RECOVERY") { A.recovery = true; A.user = null; } setUser(s && s.user); }); return sb; });
  }
  function setUser(u) {
    var was = A.user && A.user.id; A.user = u || null;
    if (was === (A.user && A.user.id) && $("acAuth").innerHTML) { $("userPill").textContent = u ? (u.email || "Account").split("@")[0] : "Sign in"; return; }
    $("userPill").textContent = u ? (u.email || "Account").split("@")[0] : "Sign in";
    if (!$("acAuth").closest("section").classList.contains("hidden")) render();
  }
  A.list = function () { return client().then(function (c) { return c.from("saved_items").select("*").order("created_at", { ascending: false }).limit(200); }).then(function (r) { if (r.error) throw r.error; return r.data; }); };
  A.add = function (kind, title, data) { return client().then(function (c) { return c.from("saved_items").insert({ user_id: A.user.id, kind: kind, title: title, data: data }); }).then(function (r) { if (r.error) throw r.error; }); };
  A.remove = function (id) { return client().then(function (c) { return c.from("saved_items").delete().eq("id", id); }).then(function (r) { if (r.error) throw r.error; }); };

  function authCard() {
    if (!enabled()) return '<h3>Accounts are not switched on yet</h3><p>Koshika keeps your saved items <b>on this device</b> for now. To turn on sign-in, the site owner adds a free Supabase project (see <span class="mono">README.md</span>).</p>';
    if (A.link && A.link.type === "recovery") return '<h3>Choose a new password</h3><p class="note">You opened a Koshika password-reset link. Type your new password and press Save.</p><label class="l" for="acNew">New password</label><div class="pw"><input class="in" id="acNew" type="password" autocomplete="new-password" placeholder="8+ characters, letters and numbers"><button type="button" class="pw-eye" data-eye="acNew" aria-label="Show password">' + K.icon("eye") + '</button></div><div class="row" style="margin-top:16px"><button class="btn" id="acLinkGo">Save new password</button><button class="btn line" id="acLinkX">Cancel</button></div><p class="note" id="acMsg" role="status" aria-live="polite" style="margin-top:12px"></p>';
    if (A.link) return '<h3>Confirm your email</h3><p class="note">One tap to finish creating your Koshika account.</p><div class="row" style="margin-top:16px"><button class="btn" id="acLinkGo">Confirm my email</button><button class="btn line" id="acLinkX">Cancel</button></div><p class="note" id="acMsg" role="status" aria-live="polite" style="margin-top:12px"></p>';
    if (A.user && A.recovery) return '<h3>Set a new password</h3><p class="note">You opened a password-reset link. Choose a new password for ' + esc(A.user.email) + '.</p><label class="l" for="acNew">New password</label><div class="pw"><input class="in" id="acNew" type="password" autocomplete="new-password" placeholder="8+ characters, letters and numbers"><button type="button" class="pw-eye" data-eye="acNew" aria-label="Show password">' + K.icon("eye") + '</button></div><div class="row" style="margin-top:16px"><button class="btn" id="acSetPw">Save new password</button></div><p class="note" id="acMsg" role="status" aria-live="polite" style="margin-top:12px"></p>';
    if (A.user) return '<h3>Signed in</h3><dl class="kv"><dt>Email</dt><dd>' + esc(A.user.email) + '</dd><dt>Since</dt><dd>' + esc((A.user.created_at || "").slice(0, 10)) + '</dd></dl><div class="row" style="margin-top:16px"><button class="btn line" id="acOut">Sign out</button><button class="btn line" id="acExport">Export my data</button><button class="btn line" id="acPwBtn">Change password</button></div>' +
      '<div id="acPwBox" class="hidden pwbox"><b>Choose a new password</b><p class="note" style="margin:4px 0 10px">At least 8 characters, with letters and numbers.</p><label class="l" for="acNew">New password</label><div class="pw"><input class="in" id="acNew" type="password" autocomplete="new-password" placeholder="8+ characters, letters and numbers"><button type="button" class="pw-eye" data-eye="acNew" aria-label="Show password">' + K.icon("eye") + '</button></div><div class="row" style="margin-top:12px"><button class="btn" id="acSetPw">Save new password</button></div></div>' +
      (K.store.get("saved", []).length ? '<p class="note" style="margin-top:14px">You also have items saved on this device.</p><button class="btn sm alt" id="acMove">Move them to my account</button>' : "") +
      '<p class="note" id="acMsg" role="status" aria-live="polite" style="margin-top:12px"></p><details class="faq" style="margin-top:10px"><summary>Delete account</summary><p>This permanently deletes your account and everything saved in it. It cannot be undone.</p><p style="margin-left:22px"><button class="btn sm line danger" id="acDel">Delete my account</button></p></details>';
    return '<h3>Sign in or create an account</h3><label class="l" for="acEmail">Email</label><input class="in" id="acEmail" type="email" autocomplete="email" placeholder="you@college.ac.in"><label class="l" for="acPass" style="margin-top:12px">Password</label><div class="pw"><input class="in" id="acPass" type="password" autocomplete="current-password" placeholder="8+ characters, letters and numbers"><button type="button" class="pw-eye" id="acEye" data-eye="acPass" aria-label="Show password" title="Show password">' + K.icon("eye") + '</button></div><div class="row" style="margin-top:16px"><button class="btn" id="acIn">Sign in</button><button class="btn alt" id="acUp">Create account</button><span style="flex:1"></span><button type="button" class="linkbtn" id="acForgot">Forgot password?</button></div><p class="note" id="acMsg" role="status" aria-live="polite" style="margin-top:12px"></p><button class="btn sm line hidden" id="acResend" style="margin-top:8px">Resend confirmation email</button>';
  }
  function render() {
    $("acAuth").innerHTML = authCard();
    var msg = function (t) { if ($("acMsg")) $("acMsg").textContent = t; };
    var note = K.store.get("authNote", ""); if (note) { K.store.set("authNote", ""); if ($("acMsg")) msg(note); else K.toast(note); }
    var friendly = function (m) {
      m = m || "";
      if (/after \d+ seconds|rate limit|too many/i.test(m)) return "Too many tries. Please wait a minute and try again.";
      if (/invalid login credentials/i.test(m)) return "Wrong email or password.";
      if (/email not confirmed/i.test(m)) { showResend(true); return "This email is not confirmed yet. Open the link in the email we sent, or tap Resend below."; }
      if (/already registered/i.test(m)) return "This email already has an account. Tap Sign in.";
      if (/weak|at least one character|should contain/i.test(m)) return "That password is too weak. Use at least 8 characters, with both letters and numbers.";
      if (/same.*password|different from the old/i.test(m)) return "Choose a password different from your current one.";
      if (/failed to fetch|network/i.test(m)) return "No connection to the login server. Check your internet and try again.";
      return m;
    };
    var showResend = function (on) { if ($("acResend")) $("acResend").classList.toggle("hidden", !on); };
    var email = function () { return $("acEmail").value.trim(); };
    var busy = function (on) { ["acIn", "acUp"].forEach(function (id) { if ($(id)) $(id).disabled = on; }); };
    var go = function (label, fn) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email())) return msg("Enter a valid email address.");
      if ($("acPass").value.length < 8) return msg("Password must be at least 8 characters.");
      if (label !== "Signing in…" && !(/[a-z]/i.test($("acPass").value) && /\d/.test($("acPass").value))) return msg("Use both letters and numbers in your password.");
      msg(label); busy(true); showResend(false);
      client().then(fn).catch(function (e) { msg(friendly(e.message)); }).then(function () { busy(false); });
    };
    $("acAuth").querySelectorAll("[data-eye]").forEach(function (b) { b.onclick = function () {
      var i = $(b.dataset.eye), show = i.type === "password";
      i.type = show ? "text" : "password";
      b.innerHTML = K.icon(show ? "eyeOff" : "eye"); b.setAttribute("aria-label", show ? "Hide password" : "Show password"); b.title = b.getAttribute("aria-label"); i.focus();
    }; });
    if ($("acPass")) $("acPass").onkeydown = function (e) { if (e.key === "Enter") $("acIn").click(); };
    if ($("acIn")) $("acIn").onclick = function () {
      go("Signing in…", function (c) { return c.auth.signInWithPassword({ email: email(), password: $("acPass").value }).then(function (r) { if (r.error) msg(friendly(r.error.message)); else { msg(""); K.toast("Signed in"); } }); });
    };
    if ($("acUp")) $("acUp").onclick = function () {
      go("Creating account…", function (c) {
        return c.auth.signUp({ email: email(), password: $("acPass").value, options: { emailRedirectTo: location.origin + "/" } }).then(function (r) {
          if (r.error) return msg(friendly(r.error.message));
          if (r.data && r.data.user && r.data.user.identities && r.data.user.identities.length === 0) return msg("This email already has an account. Tap Sign in.");
          if (r.data && r.data.session) { msg(""); K.toast("Account created. You are signed in."); return; }
          msg("Account created. We sent a confirmation link to " + email() + ". Open it (check Spam too), then tap Sign in."); showResend(true);
        });
      });
    };
    if ($("acResend")) $("acResend").onclick = function () {
      if (!email()) return msg("Enter your email first.");
      msg("Sending…");
      client().then(function (c) { return c.auth.resend({ type: "signup", email: email(), options: { emailRedirectTo: location.origin + "/" } }); })
        .then(function (r) { msg(r.error ? friendly(r.error.message) : "Sent. Check your inbox and Spam folder."); }).catch(function (e) { msg(friendly(e.message)); });
    };
    // Links from Koshika emails carry a one-time token; it is used only when the person presses the button,
    // so mail scanners that open links automatically cannot use it up first.
    if ($("acLinkX")) $("acLinkX").onclick = function () { A.link = null; render(); };
    if ($("acLinkGo")) $("acLinkGo").onclick = function () {
      var L = A.link, rec = L.type === "recovery", p = rec ? $("acNew").value : "";
      if (rec && (p.length < 8 || !(/[a-z]/i.test(p) && /\d/.test(p)))) return msg("Use at least 8 characters, with both letters and numbers.");
      $("acLinkGo").disabled = true; msg(rec ? "Saving your new password…" : "Confirming…");
      client().then(function (c) {
        return c.auth.verifyOtp({ token_hash: L.token, type: rec ? "recovery" : (L.type || "email") }).then(function (r) {
          if (r.error) throw r.error;
          return rec ? c.auth.updateUser({ password: p }).then(function (u) { if (u.error) throw u.error; }) : null;
        });
      }).then(function () {
        A.link = null; A.recovery = false; K.toast(rec ? "Password changed. You are signed in." : "Email confirmed. Welcome to Koshika!"); render();
      }).catch(function (e) {
        $("acLinkGo").disabled = false;
        msg(/expired|invalid/i.test(e.message) ? "This link has expired or was already used. Go back, tap Forgot password? and use the newest email." : friendly(e.message));
      });
    };
    if ($("acForgot")) $("acForgot").onclick = function () {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email())) return msg("Type your email above first, then tap Forgot password?");
      msg("Sending reset link…");
      client().then(function (c) { return c.auth.resetPasswordForEmail(email(), { redirectTo: location.origin + "/" }); })
        .then(function (r) { msg(r.error ? friendly(r.error.message) : "If an account exists for " + email() + ", a reset link is on its way. Check Spam too."); }).catch(function (e) { msg(friendly(e.message)); });
    };
    if ($("acPwBtn")) $("acPwBtn").onclick = function () {
      var box = $("acPwBox"), open = box.classList.toggle("hidden") === false;
      this.textContent = open ? "Cancel" : "Change password"; msg("");
      if (open) { box.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(function () { $("acNew").focus(); }, 250); }
    };
    if ($("acSetPw")) $("acSetPw").onclick = function () {
      var p = $("acNew").value; if (p.length < 8 || !(/[a-z]/i.test(p) && /\d/.test(p))) return msg("Use at least 8 characters, with both letters and numbers.");
      msg("Saving…"); $("acSetPw").disabled = true;
      client().then(function (c) { return c.auth.updateUser({ password: p }); }).then(function (r) {
        $("acSetPw").disabled = false;
        if (r.error) return msg(friendly(r.error.message));
        A.recovery = false; K.toast("Password changed"); render();
      }).catch(function (e) { $("acSetPw").disabled = false; msg(friendly(e.message)); });
    };
    if ($("acExport")) $("acExport").onclick = function () {
      K.saved.list().then(function (items) {
        K.download("koshika-my-data-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify({ account: { email: A.user.email, created_at: A.user.created_at }, exported_at: new Date().toISOString(), saved_items: items }, null, 2), "application/json");
      }).catch(function (e) { msg("Could not export (" + e.message + ")."); });
    };
    if ($("acDel")) $("acDel").onclick = function () {
      var typed = prompt("This deletes your Koshika account and everything saved in it. It cannot be undone.\n\nType DELETE to confirm.");
      if (typed !== "DELETE") return msg("Account not deleted.");
      msg("Deleting…");
      client().then(function (c) { return c.rpc("delete_my_account").then(function (r) { if (r.error) throw r.error; return c.auth.signOut(); }); })
        .then(function () { K.toast("Your account was deleted"); }).catch(function (e) { msg("Could not delete the account (" + e.message + ")."); });
    };
    if ($("acOut")) $("acOut").onclick = function () { client().then(function (c) { return c.auth.signOut(); }); };
    if ($("acMove")) $("acMove").onclick = function () { var local = K.store.get("saved", []); Promise.all(local.map(function (x) { return A.add(x.kind, x.title, x.data); })).then(function () { K.store.set("saved", []); K.toast("Moved " + local.length + " items"); render(); }).catch(function (e) { K.toast(e.message); }); };
    list();
  }
  function list() {
    $("acList").innerHTML = '<span class="spin"></span>';
    K.saved.list().then(function (items) {
      if (!items.length) { $("acList").innerHTML = '<div class="empty"><span class="big" data-ic="save"></span>Nothing saved yet. Use the Save buttons on any bench.</div>'; return; }
      $("acList").innerHTML = items.map(function (x) {
        return '<div class="res"><h4><span class="ri" data-ic="' + (ICON[x.kind] || "pin") + '"></span>' + esc(x.title) + '</h4><div class="meta">' + esc(x.kind) + " · " + esc((x.created_at || "").slice(0, 10)) + '</div><div class="row">' + open(x) + '<button class="btn sm line" data-del="' + esc(x.id) + '">Delete</button></div></div>';
      }).join("");
      $("acList").querySelectorAll("[data-del]").forEach(function (b) { b.onclick = function () { K.saved.remove(b.dataset.del).then(list); }; });
      $("acList").querySelectorAll("[data-gel]").forEach(function (b) { b.onclick = function () { var it = items.filter(function (x) { return String(x.id) === b.dataset.gel; })[0]; K.handoff("gel", { lanes: it.data.lanes }); }; });
      $("acList").querySelectorAll("[data-fa]").forEach(function (b) { b.onclick = function () { var it = items.filter(function (x) { return String(x.id) === b.dataset.fa; })[0]; K.handoff("workbench", { seq: it.data.fasta }); }; });
    }).catch(function (e) { K.error($("acList"), "Could not load saved items (" + e.message + ")."); });
  }
  function open(x) {
    var d = x.data || {};
    if (d.fasta) return '<button class="btn sm alt" data-fa="' + esc(x.id) + '">Open in Workbench</button>';
    if (d.geneId) return '<a class="btn sm alt" href="#/wiki/' + esc(d.geneId) + '">Open gene page</a>';
    if (d.af) return '<a class="btn sm alt" target="_blank" rel="noopener" href="https://alphafold.ebi.ac.uk/entry/' + esc(d.af) + '">Open in AlphaFold ↗</a>';
    if (d.pdb) return '<a class="btn sm alt" target="_blank" rel="noopener" href="https://www.rcsb.org/structure/' + esc(d.pdb) + '">Open ' + esc(d.pdb) + " ↗</a>";
    if (d.db && d.id) return '<a class="btn sm alt" target="_blank" rel="noopener" href="https://' + (d.db === "pubmed" ? "pubmed.ncbi.nlm.nih.gov/" + esc(d.id) + "/" : "www.ncbi.nlm.nih.gov/" + esc(d.db) + "/" + esc(d.accession || d.id)) + '">Open ↗</a>';
    if (d.doi) return '<a class="btn sm alt" target="_blank" rel="noopener" href="https://doi.org/' + esc(d.doi) + '">Open ↗</a>';
    if (d.lanes) return '<button class="btn sm alt" data-gel="' + esc(x.id) + '">Open in Gel Simulator</button>';
    if (d.rid) return '<span class="note">Top hit: ' + esc((d.top && d.top[0] && d.top[0].title || "").slice(0, 60)) + "</span>";
    return "";
  }
  K.views.account = {
    init: function () {
      var h = location.hash, m = /^#\/(reset|confirm)\?(.*)$/.exec(h);
      if (m) {
        var q = {}; m[2].split("&").forEach(function (kv) { var i = kv.indexOf("="); if (i > 0) q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
        if (q.token_hash) A.link = { token: q.token_hash, type: m[1] === "reset" ? "recovery" : (q.type || "email") };
        history.replaceState(null, "", location.pathname + "#/account");
      }
      if (/access_token=|error_description=|[?&#]code=/.test(h + location.search)) {
        var err = /error_description=([^&]*)/.exec(h);
        if (/type=recovery/.test(h)) A.recovery = true;
        K.store.set("authNote", A.recovery ? "Choose your new password below." : err ? "Link problem: " + decodeURIComponent(err[1].replace(/\+/g, " ")) + ". Sign in, or tap Resend for a new link." : "Email confirmed. Welcome to Koshika!");
        A.fromLink = true;
      }
      var toAccount = function () { if (A.fromLink) { A.fromLink = false; history.replaceState(null, "", location.pathname + "#/account"); window.dispatchEvent(new HashChangeEvent("hashchange")); } };
      if (!enabled()) return toAccount();
      var boot = function () { client().then(function (c) { return c.auth.getSession(); }).then(function (r) { setUser(r.data.session && r.data.session.user); }).catch(function () {}).then(toAccount); };
      // The sign-in library is 108 KB. Somebody who has never signed in does not need it,
      // and on slow mobile data that is most of the wait. So it loads only when there is a
      // saved session to restore, when a reset or confirmation link brought them here, or
      // when they actually open the Account page.
      if (A.fromLink || hasSession()) { if (!window.requestIdleCallback) boot(); else requestIdleCallback(boot, { timeout: 2500 }); }
      else {
        var once = function () {
          if (location.hash.indexOf("#/account") !== 0) return;
          window.removeEventListener("hashchange", once);
          boot();
        };
        window.addEventListener("hashchange", once);
        A.bootIfNeeded = function () { window.removeEventListener("hashchange", once); boot(); };
        once();
      }
    },
    show: render
  };
})();
