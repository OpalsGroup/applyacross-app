// ApplyAcross — Stage 7: account page (TEST build)
// Purchases with days left, refund request (by email for now, as the draft Terms say),
// your documents with their deletion dates, download your data, delete one document,
// and delete your whole account.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";
const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
const daysLeft = (d) => Math.max(0, Math.ceil((new Date(d) - new Date()) / 86400000));
const SUPPORT = "contact@applyacross.com";

async function render() {
  const { data: { session } } = await sb.auth.getSession();
  let card = $("account-card");
  if (!session) { if (card) card.remove(); return; }
  if (!card) {
    card = document.createElement("div"); card.id = "account-card"; card.className = "card";
    $("home").appendChild(card);
  }
  const [{ data: purchases }, { data: apps }] = await Promise.all([
    sb.from("purchases").select("*").order("bought_at", { ascending: false }),
    sb.from("applications").select("id,country,target_job,created_at,confirmed_at,delete_after").order("created_at", { ascending: false })]);
  const now = new Date();
  const pRows = (purchases || []).map((p) => {
    const name = p.product === "pass" ? "Job Search Pass" : "Application Pack";
    const ends = p.pass_ends_at || p.edits_until;
    const state = p.status === "refunded" ? "Refunded" : p.status === "expired" || new Date(ends) < now ? "Ended" : `${daysLeft(ends)} days left (ends ${fmt(ends)})`;
    const inRefundWindow = p.status === "active" && (now - new Date(p.bought_at)) < 14 * 86400000;
    const subject = encodeURIComponent(`Refund request - ${name} - ${p.payment_ref}`);
    const body = encodeURIComponent(`Hello,\n\nPlease refund my ${name}, bought on ${fmt(p.bought_at)} (order ${p.payment_ref}).\nAccount email: ${session.user.email}\n\nThank you.`);
    return `<li>${name}, bought ${fmt(p.bought_at)}: <strong>${esc(state)}</strong>
      ${inRefundWindow ? ` · <a href="mailto:${SUPPORT}?subject=${subject}&body=${body}">Ask for a refund</a> <span class="muted small">(14-day money-back guarantee, no reason needed)</span>` : ""}</li>`;
  }).join("");
  const aRows = (apps || []).map((a) => `<li>${esc(a.target_job || "Application")} · ${esc(a.country)} · made ${fmt(a.created_at)} ·
      <span class="muted small">deleted automatically on ${fmt(a.delete_after)}</span>
      <button type="button" class="link" data-del="${a.id}">delete now</button></li>`).join("");
  card.innerHTML = `<h2>Your account</h2>
    <p class="small">Signed in as <strong>${esc(session.user.email)}</strong>.</p>
    <h3>Purchases</h3>${pRows ? `<ul>${pRows}</ul>` : `<p class="muted small">None yet.</p>`}
    <h3>Your documents</h3>
    <p class="muted small">We delete your documents and the details you gave 30 days after your pack or pass ends. You can delete them sooner.</p>
    ${aRows ? `<ul>${aRows}</ul>` : `<p class="muted small">No documents.</p>`}
    <p><button type="button" class="link" id="acc-export">Download all my data (JSON file)</button></p>
    <h3>Delete my account</h3>
    <p class="muted small">This deletes your account, all your documents and everything you typed, at once. It cannot be undone.
      Purchase records stay for 7 years because tax law requires it, but they are no longer linked to you. Link, the Stripe service that took your payment, keeps its own records.</p>
    <label for="acc-confirm">Type DELETE to confirm</label>
    <input id="acc-confirm" type="text" autocomplete="off" style="max-width:220px">
    <button type="button" class="primary" id="acc-delete" style="background:#b00020">Delete my account</button>
    <p id="acc-msg" class="small" aria-live="polite"></p>`;

  card.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true;
    const { error } = await sb.from("applications").delete().eq("id", b.dataset.del);
    $("acc-msg").textContent = error ? "Could not delete: " + error.message : "Deleted.";
    if (!error) { render(); window.__refreshApps?.(); }
  }));
  $("acc-export").addEventListener("click", async () => {
    const [p, a, f] = await Promise.all([sb.from("purchases").select("*"), sb.from("applications").select("*"), sb.from("fit_checks").select("*")]);
    const data = { exported_at: new Date().toISOString(), email: session.user.email, purchases: p.data, applications: a.data, fit_checks: f.data };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "ApplyAcross my data.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  $("acc-delete").addEventListener("click", async () => {
    const msg = $("acc-msg");
    if ($("acc-confirm").value.trim() !== "DELETE") { msg.textContent = "Please type DELETE in the box first."; return; }
    $("acc-delete").disabled = true; msg.textContent = "Deleting…";
    const { data, error } = await sb.functions.invoke("account", { body: { action: "delete_account", confirm: "DELETE" } });
    if (error) {
      let m = error.message; try { const j = await error.context.json(); if (j.error) m = j.error; } catch {}
      msg.textContent = m; $("acc-delete").disabled = false; return;
    }
    msg.textContent = `Your account is deleted (${data.deleted.applications} documents). Goodbye.`;
    await sb.auth.signOut(); setTimeout(() => location.reload(), 2500);
  });
}

window.__refreshAccount = render;
sb.auth.onAuthStateChange(() => setTimeout(render, 500));
render();
