import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SITE_URL, PRICES } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);

const LABELS = {
  nationality: "Nationality", visa_status: "Visa status", iqama_status: "Residence (Iqama) status",
  photo: "Photo space", date_of_birth: "Date of birth", place_of_birth: "Place of birth", marital_status: "Marital status",
  notice_period: "Notice period", driving_licence: "Driving licence",
  professional_registration: "Saudi professional registration",
  right_to_work_line: "Right-to-work line", skills_based_layout: "Skills-based layout",
  town_only_address: "Town only (not full address)", full_address: "Full home address",
  graduation_years_hidden: "Hide graduation years",
};
let currentUser = null;
let countryList = [];
const label = (k) => LABELS[k] || k.replace(/_/g, " ");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function show(session) {
  const signedIn = !!session;
  $("signin").hidden = signedIn;
  $("home").hidden = !signedIn;
  $("signout").hidden = !signedIn;
  $("who").textContent = signedIn ? session.user.email : "";
  if (signedIn) { currentUser = session.user; await loadCountries(); renderBuy(); await loadPurchases(); await loadApps(); }
}

async function loadCountries() {
  const { data, error } = await sb.from("country_rules")
    .select("code,name,is_open,rules,sources_note,reviewed_on").order("is_open", { ascending: false }).order("name");
  const box = $("countries");
  if (error) { box.textContent = "Could not load countries: " + error.message; return; }
  countryList = data;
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
    <p class="muted small">Interview practice and LinkedIn text are still being built.</p>`;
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

// ---------- Stage 4: payment (Stripe Checkout, test mode until go-live) ----------
function renderBuy() {
  const g = $("buy-grid"); g.innerHTML = "";
  for (const [key, p] of Object.entries(PRICES)) {
    const card = document.createElement("div");
    card.className = "country";
    card.innerHTML = `<strong>${esc(p.name)}</strong><span>${esc(p.price)}, paid once</span><span class="small">${esc(p.what)}</span>`;
    const b = document.createElement("button");
    b.className = "primary"; b.textContent = `Buy (test) — ${p.price}`;
    b.addEventListener("click", () => openCheckout(key, b));
    card.appendChild(b); g.appendChild(card);
  }
}

async function openCheckout(key, btn) {
  $("buy-msg").textContent = "Opening the secure payment page…";
  if (btn) btn.disabled = true;
  try {
    const { data: { session: s } } = await sb.auth.getSession();
    const r = await fetch(SUPABASE_URL + "/functions/v1/create-checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + s.access_token, apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ product: key }),
    });
    const j = await r.json();
    if (!r.ok || !j.url) throw new Error(j.error || "Could not start the payment.");
    window.location.href = j.url;
  } catch (e) {
    $("buy-msg").textContent = String(e.message || e);
    if (btn) btn.disabled = false;
  }
}

async function waitForPurchase(ref) {
  $("buy-msg").textContent = "Payment received. Unlocking your purchase…";
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const { data } = await sb.from("purchases").select("payment_ref").eq("payment_ref", ref);
    if (data && data.length) {
      $("buy-msg").textContent = "Unlocked. You can see it under Your purchases.";
      await loadPurchases(); return;
    }
  }
  $("buy-msg").textContent = "The payment went through, but we have not received its confirmation yet. Refresh in a minute; if it still does not show, contact support.";
}

// Back from Stripe: ?paid=<session id>
const paidRef = new URLSearchParams(location.search).get("paid");
if (paidRef && session) { history.replaceState(null, "", location.pathname); waitForPurchase(paidRef); }
if (new URLSearchParams(location.search).get("canceled")) history.replaceState(null, "", location.pathname);

async function loadPurchases() {
  const box = $("purchases");
  const { data, error } = await sb.from("purchases").select("*").order("bought_at", { ascending: false });
  if (error) { box.textContent = "Could not load purchases: " + error.message; return; }
  setupWriter(data);
  window.__onPurchases?.(data, sb);
  if (!data.length) { box.innerHTML = `<p class="muted">Nothing bought yet.</p>`; return; }
  const fmt = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  box.innerHTML = `<ul>${data.map((p) => {
    const name = p.product === "pass" ? "Job Search Pass" : "Application Pack";
    const until = p.product === "pass" ? `pass ends ${fmt(p.pass_ends_at)}` : `edits until ${fmt(p.edits_until)}`;
    const used = `${p.sets_used_total} of ${p.sets_total_limit} set${p.sets_total_limit > 1 ? "s" : ""} used`;
    const state = p.status === "active" ? `<strong>Active</strong> · ${until} · ${used}`
      : p.status === "refunded" ? `<strong>Refunded</strong> · access ended` : `<strong>Ended</strong>`;
    return `<li>${name} — bought ${fmt(p.bought_at)} · ${state}${p.environment !== "live" ? " · test" : ""}</li>`;
  }).join("")}</ul>`;
}


// ---------- Stage 5: questions, review, "true and mine", Word and PDF ----------
const VALUE_FIELDS = { nationality: "Nationality", visa_status: "Visa status", iqama_status: "Iqama status",
  date_of_birth: "Date of birth", marital_status: "Marital status", notice_period: "Notice period",
  driving_licence: "Driving licence", right_to_work_line: "Right to work (one short line)", full_address: "Full address",
  place_of_birth: "Place of birth" };
let review = null;      // { appId, cv, letter, removed, notes, confirmed, rewrites_left, lastBody }
let writerReady = false;

function setupWriter(purchases) {
  const now = new Date();
  const usable = (purchases || []).some((p) => p.status === "active" && new Date(p.pass_ends_at || p.edits_until) > now && p.sets_used_total < p.sets_total_limit);
  $("write-card").hidden = !usable;
  if (!usable || writerReady) return;
  writerReady = true;
  const sel = $("w-country");
  sel.innerHTML = countryList.filter((c) => c.is_open).map((c) => `<option value="${c.code}">${esc(c.name)} (${esc(c.rules.doc_name)})</option>`).join("");
  sel.addEventListener("change", renderPersonal);
  $("w-email").value = currentUser.email;
  renderPersonal();
  $("w-sample").addEventListener("click", fillSample);
  $("write-form").addEventListener("submit", (e) => { e.preventDefault(); generate(); });
}

function renderPersonal() {
  const c = countryList.find((x) => x.code === $("w-country").value); if (!c) return;
  const r = c.rules;
  const on = (r.defaults_on || []).filter((k) => VALUE_FIELDS[k]);
  const opt = (r.optional_off || []).filter((k) => VALUE_FIELDS[k]);
  const notYet = [...(r.defaults_on || []), ...(r.optional_off || [])].filter((k) => !VALUE_FIELDS[k]);
  $("w-personal").innerHTML = `
    ${on.length ? `<h3>Shown in ${esc(c.name)} unless you leave it empty</h3>` + on.map((k) => `
      <label for="p-${k}">${esc(VALUE_FIELDS[k])}</label><input id="p-${k}" data-field="${k}" type="text" maxlength="120">`).join("") : ""}
    ${opt.length ? `<h3>Off unless you switch it on</h3>` + opt.map((k) => `
      <label class="check"><input type="checkbox" data-switch="${k}"> ${esc(VALUE_FIELDS[k])}</label>
      <input id="p-${k}" data-field="${k}" type="text" maxlength="120" hidden>`).join("") : ""}
    <p class="note small">${esc(r.refuse_note)}</p>
    ${notYet.length ? `<p class="muted small">Not in this test version yet: ${notYet.map((k) => esc(label(k))).join(", ")}.</p>` : ""}
    ${(r.warnings || []).map((w) => `<p class="warn small">${esc(w)}</p>`).join("")}`;
  document.querySelectorAll("[data-switch]").forEach((cb) => cb.addEventListener("change", () => {
    $("p-" + cb.dataset.switch).hidden = !cb.checked;
  }));
}

// An INVENTED person, for testing only. The advert hides a trap: Xero and a CIMA qualification
// are asked for but the person never mentions them, so they must not appear in the CV.
function fillSample() {
  $("w-name").value = "Lina Haddad"; $("w-town").value = "Leeds"; $("w-phone").value = "";
  $("w-title").value = "Finance Officer"; $("w-employer").value = "Westfield Foods";
  $("w-history").value = `INVENTED TEST PERSON - not a real CV.
Work: Accounts Assistant at Northgate Supplies Ltd, Leeds, March 2019 to June 2023. I processed supplier invoices, about 300 a month, and reconciled the bank account every week. I trained 2 new starters.
Before that: Sales Assistant at Brightway Books, 2016 to 2019. Served customers and ran the till.
Education: BA Business Studies, University of Bradford, 2016.
Skills: Excel, Sage 50, attention to detail.
Languages: English, Arabic.`;
  $("w-advert").value = `Finance Officer, Westfield Foods. You will process invoices, run bank reconciliations, manage payroll in Xero and hold a CIMA qualification.`;
}

function collect() {
  const personal = {}, switched_on = [];
  document.querySelectorAll("#w-personal [data-field]").forEach((i) => { if (i.value.trim() && !i.hidden) personal[i.dataset.field] = i.value.trim(); });
  document.querySelectorAll("#w-personal [data-switch]").forEach((cb) => { if (cb.checked) switched_on.push(cb.dataset.switch); });
  return { action: "generate", country: $("w-country").value,
    contact: { name: $("w-name").value, town: $("w-town").value, email: $("w-email").value, phone: $("w-phone").value },
    target: { title: $("w-title").value, employer: $("w-employer").value },
    personal, switched_on, history: $("w-history").value, advert: $("w-advert").value };
}

async function callWrite(body) {
  const { data, error } = await sb.functions.invoke("write", { body });
  if (error) {
    let msg = error.message;
    try { const b = await error.context.json(); if (b.error) msg = b.error; } catch {}
    throw new Error(msg);
  }
  return data;
}

async function generate(again = false) {
  const btn = again ? $("r-again") : $("w-go"), msg = again ? $("r-msg") : $("w-msg");
  const body = again ? { ...review.lastBody, application_id: review.appId } : collect();
  btn.disabled = true; msg.textContent = "Writing and checking every line… this takes about 20 to 40 seconds.";
  try {
    const d = await callWrite(body);
    review = { appId: d.application_id, cv: d.cv, letter: d.letter, removed: d.removed || [], notes: d.notes || [],
      confirmed: false, rewrites_left: d.rewrites_left, lastBody: body };
    msg.textContent = "";
    renderReview(); await loadPurchases(); await loadApps();
  } catch (e) { msg.textContent = e.message; } finally { btn.disabled = false; }
}

function renderReview() {
  const r = review, box = $("review"); box.hidden = false;
  const line = (si, li, l) => `<div class="line ${l.kind}"><span class="edit" contenteditable="true" data-s="${si}" data-l="${li}">${esc(l.text)}</span><button type="button" class="link del" data-s="${si}" data-l="${li}" aria-label="Remove this line">remove</button></div>`;
  box.innerHTML = `
    <h2>Check your ${esc(r.cv.doc_name)} and cover letter</h2>
    <p class="muted small">${esc(r.cv.country)} · ${esc(r.cv.paper)} · spelling ${esc(r.cv.spelling)}. You can change any line: click it and type. Changes are yours to check.</p>
    ${r.notes.map((n) => `<p class="warn small">${esc(n)}</p>`).join("")}
    <div class="doc">
      <p class="docname">${esc(r.cv.contact[0] || "")}</p>
      <p class="small">${r.cv.contact.slice(1).map(esc).join(" | ")}</p>
      ${r.cv.personal?.length ? `<p class="small">${r.cv.personal.map(esc).join(" | ")}</p>` : ""}
      ${r.cv.sections.map((s, si) => `<h3>${esc(s.heading)}</h3>${s.lines.map((l, li) => line(si, li, l)).join("")}`).join("")}
    </div>
    <h3>Cover letter</h3>
    <div class="doc">
      <p>${esc(r.letter.greeting)}</p>
      ${r.letter.paragraphs.map((t, pi) => `<p class="edit" contenteditable="true" data-p="${pi}">${esc(t)}</p>`).join("")}
      <p>${esc(r.letter.signoff)}<br>${esc(r.letter.name)}</p>
    </div>
    ${r.removed.length ? `<h3>Taken out: not in what you told us</h3>
      <p class="muted small">If one of these is true, add it to your own words above (in the questions) and write again, or type it into the document yourself.</p>
      <ul class="removed">${r.removed.map((x) => `<li><span>${esc(x.text)}</span><br><span class="muted small">${esc(x.why)}</span></li>`).join("")}</ul>` : `<p class="muted small">Nothing had to be taken out.</p>`}
    <hr>
    <label class="check"><input type="checkbox" id="r-true"> Everything here is true and mine.</label>
    <button type="button" class="primary" id="r-confirm">Confirm</button>
    <div id="r-downloads" ${r.confirmed ? "" : "hidden"}>
      <p class="small">Download:</p>
      <button type="button" class="primary" data-dl="cv-docx">${esc(r.cv.doc_name === "resume" ? "Resume" : "CV")} (Word)</button>
      <button type="button" class="primary" data-dl="cv-pdf">${esc(r.cv.doc_name === "resume" ? "Resume" : "CV")} (PDF)</button>
      <button type="button" class="primary" data-dl="letter-docx">Cover letter (Word)</button>
      <button type="button" class="primary" data-dl="letter-pdf">Cover letter (PDF)</button>
    </div>
    <p class="small">${r.rewrites_left > 0 ? `<button type="button" class="link" id="r-again">Write it again</button> (${r.rewrites_left} left for this application)` : ""}</p>
    <p id="r-msg" class="small" aria-live="polite"></p>
    <div id="extras"></div>`;
  box.querySelectorAll("[data-s][contenteditable]").forEach((el) => el.addEventListener("input", () => {
    review.cv.sections[el.dataset.s].lines[el.dataset.l].text = el.textContent.trim(); unconfirm();
  }));
  box.querySelectorAll("[data-p]").forEach((el) => el.addEventListener("input", () => {
    review.letter.paragraphs[el.dataset.p] = el.textContent.trim(); unconfirm();
  }));
  box.querySelectorAll("button.del").forEach((b) => b.addEventListener("click", () => {
    const s = review.cv.sections[b.dataset.s]; s.lines.splice(b.dataset.l, 1);
    review.cv.sections = review.cv.sections.filter((x) => x.lines.length); unconfirm(); renderReview();
  }));
  $("r-confirm").addEventListener("click", confirmDoc);
  box.querySelectorAll("[data-dl]").forEach((b) => b.addEventListener("click", () => download(b.dataset.dl)));
  if ($("r-again")) $("r-again").addEventListener("click", () => generate(true));
  window.__onReview?.(review, callWrite);
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

function unconfirm() {
  if (!review.confirmed) return;
  review.confirmed = false; $("r-downloads").hidden = true; $("r-true").checked = false;
  $("r-msg").textContent = "You changed the document. Please tick the box and confirm again before downloading.";
}

async function confirmDoc() {
  if (!$("r-true").checked) { $("r-msg").textContent = "Please tick the box first. We can only give you files you confirm are true and yours."; return; }
  $("r-confirm").disabled = true;
  try {
    const cvClean = { ...review.cv, sections: review.cv.sections.map((s) => ({ ...s, lines: s.lines.filter((l) => l.text) })).filter((s) => s.lines.length) };
    const letterClean = { ...review.letter, paragraphs: review.letter.paragraphs.filter(Boolean) };
    await callWrite({ action: "confirm", application_id: review.appId, true_and_mine: true, cv: cvClean, letter: letterClean });
    review.cv = cvClean; review.letter = letterClean; review.confirmed = true;
    $("r-downloads").hidden = false; $("r-msg").textContent = "Confirmed. You can download your files now.";
    await loadApps();
  } catch (e) { $("r-msg").textContent = e.message; } finally { $("r-confirm").disabled = false; }
}

let libs = null;
async function download(kind) {
  if (!review.confirmed) return;
  $("r-msg").textContent = "Making the file…";
  try {
    if (!libs) {
      const [D, P, docs] = await Promise.all([
        import("https://cdn.jsdelivr.net/npm/docx@9.16.2/+esm"),
        import("https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm"),
        import("./docs.js")]);
      libs = { D, jsPDF: P.jsPDF || P.default?.jsPDF || P.default, docs };
    }
    const { D, jsPDF, docs } = libs, cv = review.cv, letter = review.letter;
    let blob, name;
    if (kind === "cv-docx") { blob = await D.Packer.toBlob(docs.cvDocx(D, cv)); name = docs.fileName("cv", cv, "docx"); }
    if (kind === "letter-docx") { blob = await D.Packer.toBlob(docs.letterDocx(D, letter, cv)); name = docs.fileName("letter", cv, "docx"); }
    if (kind === "cv-pdf") { blob = docs.cvPdf(jsPDF, cv).output("blob"); name = docs.fileName("cv", cv, "pdf"); }
    if (kind === "letter-pdf") { blob = docs.letterPdf(jsPDF, letter, cv).output("blob"); name = docs.fileName("letter", cv, "pdf"); }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $("r-msg").textContent = "Downloaded: " + name;
  } catch (e) { $("r-msg").textContent = "Could not make the file: " + e.message; }
}

async function loadApps() {
  const { data, error } = await sb.from("applications")
    .select("id,country,target_job,created_at,confirmed_at,generations,cv,cover_letter,removed_lines,notes,purchase_id")
    .order("created_at", { ascending: false });
  if (error || !data || !data.length) { $("apps-card").hidden = true; return; }
  $("apps-card").hidden = false;
  const fmt = (d) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  $("apps").innerHTML = `<ul>${data.map((a, i) => `<li>${esc(a.target_job || "Application")} · ${esc(a.country)} · ${fmt(a.created_at)} · ${a.confirmed_at ? "confirmed" : "not confirmed yet"} <button type="button" class="link" data-open="${i}">open</button></li>`).join("")}</ul>`;
  $("apps").querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => {
    const a = data[b.dataset.open];
    review = { appId: a.id, cv: a.cv, letter: a.cover_letter, removed: a.removed_lines || [], notes: a.notes || [],
      confirmed: !!a.confirmed_at, rewrites_left: 0, lastBody: null };
    renderReview();
  }));
}

window.__refreshPurchases = loadPurchases;
window.__refreshApps = async () => { await loadApps(); };

// TEST BUILD ONLY: lets the builder check the review screen and the four files
// without a signed-in session. Remove before go-live (listed in the go-live checks).
window.__stage5test = {
  show(d) { review = { appId: null, cv: d.cv, letter: d.letter, removed: d.removed || [], notes: d.notes || [], confirmed: true, rewrites_left: 0, lastBody: null }; $("home").hidden = false; renderReview(); return true; },
  async files() {
    const [D, P, docs] = await Promise.all([import("https://cdn.jsdelivr.net/npm/docx@9.16.2/+esm"), import("https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm"), import("./docs.js")]);
    const jsPDF = P.jsPDF || P.default?.jsPDF || P.default, cv = review.cv, letter = review.letter;
    const out = {};
    out[docs.fileName("cv", cv, "docx")] = (await D.Packer.toBlob(docs.cvDocx(D, cv))).size;
    out[docs.fileName("letter", cv, "docx")] = (await D.Packer.toBlob(docs.letterDocx(D, letter, cv))).size;
    out[docs.fileName("cv", cv, "pdf")] = docs.cvPdf(jsPDF, cv).output("blob").size;
    out[docs.fileName("letter", cv, "pdf")] = docs.letterPdf(jsPDF, letter, cv).output("blob").size;
    return out;
  },
};
