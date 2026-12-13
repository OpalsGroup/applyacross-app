import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SITE_URL } from "./config.js";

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
const label = (k) => LABELS[k] || k.replace(/_/g, " ");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function show(session) {
  const signedIn = !!session;
  $("signin").hidden = signedIn;
  $("home").hidden = !signedIn;
  $("signout").hidden = !signedIn;
  $("who").textContent = signedIn ? session.user.email : "";
  if (signedIn) await loadCountries();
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
    <p class="muted small">Next steps in this test build (free check, payment, CV and cover letter) are being built.</p>`;
  d.scrollIntoView({ behavior: "smooth", block: "start" });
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
