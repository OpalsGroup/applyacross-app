// ApplyAcross — Stage 6: Job Search Pass extras (TEST build)
// Fair-use counter, interview practice and LinkedIn profile text.
// Practice only: no visa, immigration or legal advice. We never sign in to LinkedIn.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let activePass = null;
const css = document.createElement("style");
css.textContent = ".pre{white-space:pre-wrap} #x-out h4{margin:.9rem 0 .2rem} ol.qs textarea{margin-top:.4rem} #extras .primary{margin-right:.5rem}";
document.head.appendChild(css);

// 6.3 Fair-use counter: "3 of 10 today · 41 of 100 this pass"
window.__onPurchases = async (purchases, sb) => {
  const now = new Date();
  activePass = (purchases || []).find((p) => p.product === "pass" && p.status === "active" && new Date(p.pass_ends_at) > now) || null;
  let box = $("fair-use");
  if (!activePass) { if (box) box.remove(); return; }
  const today = new Date().toISOString().slice(0, 10);   // the server counts days in UTC
  const [{ data: du }, { data: ex }] = await Promise.all([
    sb.from("daily_use").select("sets_used").eq("purchase_id", activePass.id).eq("day", today).maybeSingle(),
    sb.from("extras_use").select("kind,n").eq("purchase_id", activePass.id).eq("day", today)]);
  const n = (k) => (ex || []).find((x) => x.kind === k)?.n || 0;
  if (!box) { box = document.createElement("p"); box.id = "fair-use"; box.className = "note small"; $("purchases").after(box); }
  box.innerHTML = `<strong>Job Search Pass today:</strong> ${du?.sets_used || 0} of ${activePass.sets_daily_limit} CV sets · ` +
    `${activePass.sets_used_total} of ${activePass.sets_total_limit} this pass · ` +
    `interview question sets ${n("interview_questions")} of 10 · answer feedback ${n("interview_feedback")} of 30 · LinkedIn text ${n("linkedin")} of 5. ` +
    `Ends ${new Date(activePass.pass_ends_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}; it does not renew by itself.`;
};

window.__onReview = (review, callWrite) => {
  const box = $("extras");
  if (!box || !review?.appId) return;
  if (!activePass) {
    box.innerHTML = `<hr><p class="muted small">Interview practice and LinkedIn profile text come with the Job Search Pass.</p>`;
    return;
  }
  box.innerHTML = `<hr><h3>Job Search Pass extras</h3>
    <p class="muted small">Practice only. We do not give visa, immigration or legal advice, and we never sign in to LinkedIn for you.</p>
    <button type="button" class="primary" id="x-q">Interview practice for this job</button>
    <button type="button" class="primary" id="x-li">LinkedIn profile text</button>
    <p id="x-msg" class="small" aria-live="polite"></p>
    <div id="x-out"></div>`;
  const msg = $("x-msg"), out = $("x-out");
  const run = async (btn, label, body, show) => {
    btn.disabled = true; msg.textContent = label;
    try { const d = await callWrite(body); msg.textContent = ""; show(d); window.__refreshPurchases?.(); }
    catch (e) { msg.textContent = e.message; } finally { btn.disabled = false; }
  };

  // 6.1 Interview practice
  $("x-q").addEventListener("click", (e) => run(e.target, "Preparing questions… about 15 seconds.",
    { action: "interview_questions", application_id: review.appId }, (d) => {
      out.innerHTML = `<h3>Practice questions</h3>
        ${(d.tips || []).length ? `<ul>${d.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        <ol class="qs">${(d.questions || []).map((q, i) => `<li><strong>${esc(q.question)}</strong>
          <br><span class="muted small">Why they ask: ${esc(q.why)}</span>
          <br><span class="muted small">From your own experience: ${esc(q.hint)}</span>
          <textarea id="x-a${i}" rows="4" placeholder="Type your answer here, then ask for feedback"></textarea>
          <button type="button" class="link" data-fb="${i}">Get feedback on my answer</button>
          <div id="x-f${i}" aria-live="polite"></div></li>`).join("")}</ol>
        <p class="muted small">Question sets left today: ${esc(d.left_today)}.</p>`;
      out.querySelectorAll("[data-fb]").forEach((b) => b.addEventListener("click", () => {
        const i = b.dataset.fb, q = d.questions[i];
        run(b, "Reading your answer… about 10 seconds.",
          { action: "interview_feedback", application_id: review.appId, question: q.question, answer: $("x-a" + i).value }, (f) => {
            $("x-f" + i).innerHTML = `<div class="card">
              ${f.good?.length ? `<p><strong>Good:</strong></p><ul>${f.good.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
              ${f.improve?.length ? `<p><strong>To improve:</strong></p><ul>${f.improve.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
              ${f.outline ? `<p><strong>A better shape:</strong></p><p class="pre">${esc(f.outline)}</p>` : ""}
              <p class="muted small">Feedback left today: ${esc(f.left_today)}. Practice only.</p></div>`;
          });
      }));
    }));

  // 6.2 LinkedIn profile text, checked by the Fact Guard
  $("x-li").addEventListener("click", (e) => run(e.target, "Writing and checking your LinkedIn text… about 20 seconds.",
    { action: "linkedin", application_id: review.appId }, (d) => {
      const block = (title, lines) => lines?.length ? `<h4>${title}</h4><div class="doc">${lines.map((l) => `<p>${l.kind === "bullet" ? "• " : ""}${esc(l.text)}</p>`).join("")}</div>
        <button type="button" class="link" data-copy="${esc(lines.map((l) => (l.kind === "bullet" ? "• " : "") + l.text).join("\n"))}">Copy</button>` : "";
      out.innerHTML = `<h3>LinkedIn profile text</h3>
        <p class="muted small">Copy each part into your LinkedIn profile yourself. Every line comes from what you told us.</p>
        ${d.headline ? block("Headline", [{ kind: "text", text: d.headline }]) : ""}
        ${block("About", d.about)}${block("Experience", d.experience)}${block("Skills", d.skills)}
        ${d.removed?.length ? `<h4>Taken out: not in what you told us</h4><ul class="removed">${d.removed.map((x) => `<li>${esc(x.text)}<br><span class="muted small">${esc(x.why)}</span></li>`).join("")}</ul>` : ""}
        <p class="muted small">LinkedIn texts left today: ${esc(d.left_today)}.</p>`;
      out.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; } catch { b.textContent = "Select the text and copy it"; }
      }));
    }));
};
