// Vercel function at /api/tally-confirm. Tally calls it on every completed
// application (form Dq157E); it emails the applicant a short confirmation through
// Resend. No dependencies: Node's crypto and fetch only.
//
// Needs two env vars in Vercel (Production only), set by James, never in git:
//   RESEND_API_KEY        a Resend key allowed to send from startupincubatorsd.com
//   TALLY_SIGNING_SECRET  the signing secret on the form's webhook in Tally
// Without them it answers 500 and sends nothing.

import { createHmac, timingSafeEqual } from "node:crypto";

const FORM_ID = "Dq157E";
// Sent as James; a blind copy of each one lands in his inbox. Replies go to him.
const FROM = "James at SIC <james@startupincubatorsd.com>";
const COPY_TO = "james@startupincubatorsd.com";
const SUBJECT = "We got your SIC application";
// The applicant's own address. The form also asks for reference emails, which
// must never get this email, so match this label first.
const APPLICANT_EMAIL_LABEL = "ucsd email";
const NAME_LABEL = "full name";

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function sameSecret(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Tally sends Tally-Signature: base64 HMAC-SHA256 of the JSON payload.
function signatureOk(raw, parsed, header, secret) {
  if (!header) return false;
  const bodies = [raw, JSON.stringify(parsed)];
  return bodies.some((b) => sameSecret(header, createHmac("sha256", secret).update(b).digest("base64")));
}

function applicantEmail(fields) {
  const emails = fields.filter((f) => f && f.type === "INPUT_EMAIL" && typeof f.value === "string");
  const labelled = emails.find((f) => String(f.label || "").trim().toLowerCase() === APPLICANT_EMAIL_LABEL);
  const value = ((labelled || emails[0]) || {}).value || "";
  const email = value.trim();
  return /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email) && email.length <= 254 ? email : null;
}

function firstName(fields) {
  const f = fields.find((x) => x && String(x.label || "").trim().toLowerCase() === NAME_LABEL);
  const name = typeof (f && f.value) === "string" ? f.value.trim().split(/\s+/)[0] : "";
  return name.replace(/[^\p{L}\p{M}'’.-]/gu, "").slice(0, 40);
}

function emailText(first) {
  return [
    first ? `Hi ${first},` : "Hi,",
    "",
    "Thanks for applying to the Startup Incubator Club founder pilot. Your application is in.",
    "",
    "I'll be in touch about next steps. If you have questions in the meantime, just reply to this email.",
    "",
    "James",
    "Startup Incubator Club",
    "https://startupincubatorsd.com",
  ].join("\n");
}

export async function POST(request) {
  const apiKey = process.env.RESEND_API_KEY;
  const secret = process.env.TALLY_SIGNING_SECRET;
  if (!apiKey || !secret) {
    console.error("tally-confirm: RESEND_API_KEY or TALLY_SIGNING_SECRET is not set");
    return json(500, { error: "not configured" });
  }

  const raw = await request.text();
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(400, { error: "bad json" });
  }
  if (!signatureOk(raw, payload, request.headers.get("tally-signature"), secret)) {
    return json(401, { error: "bad signature" });
  }

  const data = (payload && payload.data) || {};
  if (data.formId !== FORM_ID) return json(200, { skipped: "other form" });
  const fields = Array.isArray(data.fields) ? data.fields : [];
  const to = applicantEmail(fields);
  if (!to) return json(200, { skipped: "no email" });

  const id = data.submissionId || data.responseId || payload.eventId;
  let res;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        // Tally retries failed deliveries; Resend sends once per key (24 hours).
        "Idempotency-Key": `tally-${id}`,
      },
      body: JSON.stringify({ from: FROM, to: [to], bcc: [COPY_TO], subject: SUBJECT, text: emailText(firstName(fields)) }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.error(`tally-confirm: Resend unreachable for ${id}: ${err && err.name}`);
    return json(502, { error: "send failed" });
  }
  if (!res.ok) {
    console.error(`tally-confirm: Resend answered ${res.status} for ${id}`);
    return json(502, { error: "send failed" });
  }
  return json(200, { sent: true });
}
