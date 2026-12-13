import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SITE_URL, PADDLE_ENV, PADDLE_CLIENT_TOKEN, PRICES } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);

const LABELS = {
  nationality: "Nationality", visa_status: "Visa status", iqama_status: "Residence (Iqama) status",
  photo: "Photo space", date_of_birth: "Date of birth", marital_status: "Marital status",
  notice_period: "Notice period", driving_licence: "Driving licence",
  professional_registration: "Saudi professional registration",
  right_to_work_line: "Right-to-work line", skills_based_layout: "Skills-based layout",
  town_only_address: "Town only (not full address)", full_address: "Full home address",
  graduation_years_hidden: "Hide graduation years",
};
let currentUser = null;
const label = (k) => LABELS[k] || k.replace(/_/g, " ");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function show(session) {
  const signedIn = !!session;
  $("signin").hidden = signedIn;
  $("home").hidden = !signedIn;
  $("signout").hidden = !signedIn;
  $("who").textContent = signedIn ? session.user.email : "";
  if (signedIn) { currentUser = session.user; await loadCountries(); renderBuy(); await loadPurchases(); }
}

async function loadCountries() {
  const { data, error } = await sb.from("country_rules")
    .select("code,name,is_open,rules,sources_note,reviewed_on").order("is_open", { ascending: false }).order("name");
  const box = $("countries");
  if (error) { box.textContent = "Could not load countries: " + error.message; return; }
  box.innerHTML = "";
  for (const c of data) {
    const b = document.createElement("button");
    b.className = "country" + (c.is_open ? "" : " soon");
    b.disabled = !c.is_open;
    b.innerHTML = `<strong>${esc(c.name)}</strong><span>${c.is_open ? esc(c.rules.doc_name) : "Coming soon"}</span>`;
    if (c.is_open) b.addEventListener("click", () => showCountry(c));
    box.appendChild(b);
  }
}

function showCountry(c) {
  const r = c.rules, d = $("country-detail");
  const list = (arr) => arr && arr.length ? arr.map((k) => `<li>${esc(label(k))}</li>`).join("") : "<li>None</li>";
  d.hidden = false;
  d.innerHTML = `
    <h2>${esc(c.name)}</h2>
    <p>Document: <strong>${esc(r.doc_name)}</strong> · up to <strong>${r.max_pages} pages</strong> · ${esc(r.paper)} · spelling ${esc(r.spelling)}</p>
    <div class="cols">
      <div><h3>On unless you remove it</h3><ul>${list(r.defaults_on)}</ul></div>
      <div><h3>Off unless you switch it on</h3><ul>${list(r.optional_off)}</ul></div>
    </div>
    <p class="note">${esc(r.refuse_note)}</p>
    ${(r.warnings || []).map((w) => `<p class="warn">${esc(w)}</p>`).join("")}
    <p class="muted small">Sources: ${esc(c.sources_note)} Last checked ${esc(c.reviewed_on)}. Common practice, not law.</p>
    <hr>
    <h3>Free country fit check</h3>
    <p class="muted small">Paste your CV as text. We compare it with ${esc(c.name)} customs and tell you what to change. Your CV is not stored. Three free checks a day.</p>
    <textarea id="fit-cv" rows="12" placeholder="Paste your CV here"></textarea>
    <p class="small"><button type="button" id="fit-sample" class="link">Fill in an invented sample CV (for testing)</button></p>
    <button type="button" id="fit-run" class="primary">Check my CV for ${esc(c.name)}</button>
    <div id="fit-result" aria-live="polite"></div>
    <p class="muted small">Payment, the CV and cover letter are still being built.</p>`;
  $("fit-sample").addEventListener("click", () => { $("fit-cv").value = SAMPLE_CV; });
  $("fit-run").addEventListener("click", () => runFitCheck(c));
  d.scrollIntoView({ behavior: "smooth", block: "start" });
}

// An INVENTED person, for testing only. Not a real CV.
const SAMPLE_CV = `INVENTED SAMPLE — NOT A REAL PERSON
Daniel Okoro-Reyes
Date of birth: 14 March 1990 | Married | Nationality: Kenyan
Phone: +000 000 0000 | Email: daniel.sample@example.com
Photo: attached

PROFILE
Logistics coordinator with 8 years of experience in warehouse planning and shipping.

EXPERIENCE
2019 – now  Logistics Coordinator, Brightline Freight (invented), Nairobi
- Plan daily dispatch for 40 trucks
- Cut late deliveries from 12% to 5% in 2022
2016 – 2019  Warehouse Supervisor, Kestrel Stores (invented), Mombasa
- Led a team of 15 pickers

EDUCATION
BSc Supply Chain Management, 2015, University of Eastbridge (invented)

SKILLS
SAP inventory module, Excel, forklift licence
Religion: Christian

REFERENCES
Mr J. Sample, Brightline Freight, +000 000 0001`;

async function runFitCheck(c) {
  const out = $("fit-result"), btn = $("fit-run");
  const cv = $("fit-cv").value.trim();
  if (cv.length < 200) { out.innerHTML = `<p class="warn">Please paste your whole CV first.</p>`; return; }
  btn.disabled = true; out.innerHTML = `<p class="muted">Checking… this takes about 10 seconds.</p>`;
  try {
    const { data, error } = await sb.functions.invoke("fit-check", { body: { country: c.code, cv } });
    if (error) {
      let msg = error.message;
      try { const b = await error.context.json(); if (b.error) msg = b.error; } catch {}
      out.innerHTML = `<p class="warn">${esc(msg)}</p>`; return;
    }
    const r = data.report || {};
    out.innerHTML = `
      <div class="card">
        <p><strong>${esc(r.fit || "")}</strong> — ${esc(r.overall || "")}</p>
        ${r.keep?.length ? `<h3>Already fits</h3><ul>${r.keep.map((k) => `<li>${esc(k)}</li>`).join("")}</ul>` : ""}
        ${r.change?.length ? `<h3>What to change</h3><ol>${r.change.map((x) => `<li><strong>${esc(x.what)}</strong><br><span class="muted">${esc(x.why)}</span></li>`).join("")}</ol>` : ""}
        ${r.length ? `<p>${esc(r.length)}</p>` : ""}
        <p class="muted small">Free checks left today: ${esc(data.checks_left_today)}. Common practice, not law. Checked by AI.</p>
      </div>`;
  } catch (e) {
    out.innerHTML = `<p class="warn">Something went wrong: ${esc(e.message)}</p>`;
  } finally { btn.disabled = false; }
}

$("signin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("email").value.trim();
  $("signin-msg").textContent = "Sending…";
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: SITE_URL } });
  $("signin-msg").textContent = error ? "Could not send the link: " + error.message
    : "Check your email for the sign-in link. It works once.";
});

$("signout").addEventListener("click", async () => { await sb.auth.signOut(); });

sb.auth.onAuthStateChange((_event, session) => { show(session); });
const { data: { session } } = await sb.auth.getSession();
show(session);

// ---------- Stage 4: test payment (Paddle sandbox) ----------
let paddleReady = false;
function initPaddle() {
  if (paddleReady || !window.Paddle) return;
  window.Paddle.Environment.set(PADDLE_ENV);
  window.Paddle.Initialize({
    token: PADDLE_CLIENT_TOKEN,
    checkout: { settings: { displayMode: "overlay", theme: "light", locale: "en" } },
    eventCallback: (ev) => {
      if (ev.name === "checkout.completed") {
        $("buy-msg").textContent = "Payment received by Paddle. Unlocking your purchase…";
        waitForPurchase(ev.data?.transaction_id);
      }
    },
  });
  paddleReady = true;
}

function renderBuy() {
  const g = $("buy-grid"); g.innerHTML = "";
  for (const [key, p] of Object.entries(PRICES)) {
    const card = document.createElement("div");
    card.className = "country";
    card.innerHTML = `<strong>${esc(p.name)}</strong><span>${esc(p.price)}, paid once</span><span class="small">${esc(p.what)}</span>`;
    const b = document.createElement("button");
    b.className = "primary"; b.textContent = `Buy (test) — ${p.price}`;
    b.addEventListener("click", () => openCheckout(key));
    card.appendChild(b); g.appendChild(card);
  }
}

function openCheckout(key) {
  initPaddle();
  if (!window.Paddle) { $("buy-msg").textContent = "The payment window could not load. Please refresh the page."; return; }
  $("buy-msg").textContent = "";
  window.Paddle.Checkout.open({
    items: [{ priceId: PRICES[key].id, quantity: 1 }],
    customer: { email: currentUser.email },
    customData: { user_id: currentUser.id },
  });
}

async function waitForPurchase(txnId) {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const { data } = await sb.from("purchases").select("paddle_txn_id").eq("paddle_txn_id", txnId);
    if (data && data.length) {
      $("buy-msg").textContent = "Unlocked. You can see it under Your purchases.";
      await loadPurchases(); return;
    }
  }
  $("buy-msg").textContent = "Paddle took the payment, but we have not received its confirmation yet. Refresh in a minute; if it still does not show, contact support.";
}

async function loadPurchases() {
  const box = $("purchases");
  const { data, error } = await sb.from("purchases").select("*").order("bought_at", { ascending: false });
  if (error) { box.textContent = "Could not load purchases: " + error.message; return; }
  if (!data.length) { box.innerHTML = `<p class="muted">Nothing bought yet.</p>`; return; }
  const fmt = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  box.innerHTML = `<ul>${data.map((p) => {
    const name = p.product === "pass" ? "Job Search Pass" : "Application Pack";
    const until = p.product === "pass" ? `pass ends ${fmt(p.pass_ends_at)}` : `edits until ${fmt(p.edits_until)}`;
    const used = `${p.sets_used_total} of ${p.sets_total_limit} set${p.sets_total_limit > 1 ? "s" : ""} used`;
    const state = p.status === "active" ? `<strong>Active</strong> · ${until} · ${used}`
      : p.status === "refunded" ? `<strong>Refunded</strong> · access ended` : `<strong>Ended</strong>`;
    return `<li>${name} — bought ${fmt(p.bought_at)} · ${state}${p.environment === "sandbox" ? " · test" : ""}</li>`;
  }).join("")}</ul>`;
}
