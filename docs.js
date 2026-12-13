// ApplyAcross — Word and PDF files, made in the customer's browser (Stage 5.7).
// One column, standard headings, normal fonts, no tables, boxes, pictures, headers or footers,
// so applicant tracking systems read the text in order.
// The libraries are passed in, so the same code runs in the browser and in the tests.

const PAPER = { A4: { w: 11906, h: 16838, pw: 595.28, ph: 841.89 }, Letter: { w: 12240, h: 15840, pw: 612, ph: 792 } };

function today(spelling) {
  const d = new Date();
  return spelling === "en-US"
    ? d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
export function fileName(kind, cv, ext) {
  const who = String(cv.contact?.[0] || "").replace(/[^\p{L}\p{N} ._-]/gu, "").trim();
  const what = kind === "letter" ? "Cover letter" : (cv.doc_name === "resume" ? "Resume" : "CV");
  return `${what}${who ? " - " + who : ""}.${ext}`;
}
const contactLine = (cv) => (cv.contact || []).slice(1).join("  |  ");

// ---------- Word ----------
export function cvDocx(D, cv) {
  const { Document, Paragraph, TextRun, HeadingLevel } = D;
  const p = PAPER[cv.paper] || PAPER.A4;
  const kids = [
    new Paragraph({ children: [new TextRun({ text: cv.contact?.[0] || "", bold: true, size: 32 })], spacing: { after: 60 } }),
    new Paragraph({ children: [new TextRun({ text: contactLine(cv), size: 21 })], spacing: { after: 60 } }),
  ];
  if (cv.personal?.length) kids.push(new Paragraph({ children: [new TextRun({ text: cv.personal.join("  |  "), size: 21 })], spacing: { after: 120 } }));
  for (const s of cv.sections || []) {
    kids.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: s.heading, bold: true, size: 24, color: "000000" })], spacing: { before: 240, after: 80 } }));
    for (const l of s.lines) {
      if (l.kind === "role") kids.push(new Paragraph({ children: [new TextRun({ text: l.text, bold: true })], spacing: { before: 120, after: 40 } }));
      else if (l.kind === "bullet") kids.push(new Paragraph({ text: l.text, bullet: { level: 0 }, spacing: { after: 40 } }));
      else kids.push(new Paragraph({ text: l.text, spacing: { after: 60 } }));
    }
  }
  return new Document({
    creator: "ApplyAcross", title: fileName("cv", cv, "").replace(/\.$/, ""),
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{ properties: { page: { size: { width: p.w, height: p.h }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: kids }],
  });
}

export function letterDocx(D, letter, cv) {
  const { Document, Paragraph, TextRun } = D;
  const p = PAPER[cv.paper] || PAPER.A4;
  const P = (text, opts = {}) => new Paragraph({ children: [new TextRun({ text, ...opts })], spacing: { after: 200 } });
  const kids = [
    new Paragraph({ children: [new TextRun({ text: cv.contact?.[0] || "", bold: true, size: 28 })], spacing: { after: 40 } }),
    P(contactLine(cv), { size: 21 }),
    P(today(cv.spelling)),
    P(letter.greeting),
    ...letter.paragraphs.map((t) => P(t)),
    new Paragraph({ children: [new TextRun(letter.signoff)], spacing: { after: 480 } }),
    P(letter.name),
  ];
  return new Document({
    creator: "ApplyAcross", title: fileName("letter", cv, "").replace(/\.$/, ""),
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{ properties: { page: { size: { width: p.w, height: p.h }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children: kids }],
  });
}

// ---------- PDF ----------
function pdfWriter(jsPDF, cv, margin) {
  const paper = PAPER[cv.paper] || PAPER.A4;
  const doc = new jsPDF({ unit: "pt", format: cv.paper === "Letter" ? "letter" : "a4" });
  const width = paper.pw - 2 * margin;
  let y = margin;
  const put = (text, { size = 11, bold = false, indent = 0, before = 0, after = 4, bullet = false } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size);
    const lh = size * 1.3;
    const lines = doc.splitTextToSize(String(text), width - indent - (bullet ? 12 : 0));
    y += before;
    lines.forEach((ln, i) => {
      if (y + lh > paper.ph - margin) { doc.addPage(); y = margin; }
      if (bullet && i === 0) doc.text("•", margin + indent, y + size);
      doc.text(ln, margin + indent + (bullet ? 12 : 0), y + size);
      y += lh;
    });
    y += after;
  };
  return { doc, put };
}

export function cvPdf(jsPDF, cv) {
  const { doc, put } = pdfWriter(jsPDF, cv, 56);
  doc.setProperties({ title: fileName("cv", cv, "").replace(/\.$/, ""), creator: "ApplyAcross" });
  put(cv.contact?.[0] || "", { size: 16, bold: true, after: 2 });
  put(contactLine(cv), { size: 10.5, after: 2 });
  if (cv.personal?.length) put(cv.personal.join("  |  "), { size: 10.5, after: 2 });
  for (const s of cv.sections || []) {
    put(s.heading, { size: 12, bold: true, before: 10, after: 3 });
    for (const l of s.lines) {
      if (l.kind === "role") put(l.text, { bold: true, before: 4, after: 2 });
      else if (l.kind === "bullet") put(l.text, { bullet: true, indent: 4, after: 2 });
      else put(l.text, { after: 3 });
    }
  }
  return doc;
}

export function letterPdf(jsPDF, letter, cv) {
  const { doc, put } = pdfWriter(jsPDF, cv, 72);
  doc.setProperties({ title: fileName("letter", cv, "").replace(/\.$/, ""), creator: "ApplyAcross" });
  put(cv.contact?.[0] || "", { size: 14, bold: true, after: 2 });
  put(contactLine(cv), { size: 10.5, after: 12 });
  put(today(cv.spelling), { after: 12 });
  put(letter.greeting, { after: 10 });
  for (const t of letter.paragraphs) put(t, { after: 10 });
  put(letter.signoff, { after: 30 });
  put(letter.name);
  return doc;
}
