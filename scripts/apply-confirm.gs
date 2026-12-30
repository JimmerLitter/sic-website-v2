// SIC applicant confirmation email: a Google Apps Script web app.
//
// Runs in James's Google account (james@startupincubatorsd.com) at script.google.com,
// not on the website. Tally's webhook on the apply form (Dq157E) posts each completed
// application here, and the script sends the applicant a short confirmation from
// james@'s own Gmail, so it shows in his Sent folder and replies thread normally.
//
// Setup (AGENTS.md, "Applicant confirmation email"):
//   1. Project Settings > Script properties: CONFIRM_KEY = a long random string.
//   2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
//   3. Tally webhook URL: <web app URL>/<CONFIRM_KEY>  (the URL ends .../exec/<key>)
// Apps Script can't read request headers, so the key in the URL stands in for
// Tally's signature check. Without CONFIRM_KEY it sends nothing.

const FORM_ID = "Dq157E";
const SUBJECT = "We got your SIC application";
// The applicant's own address. The form also asks for reference emails, which
// must never get this email, so match this label first.
const APPLICANT_EMAIL_LABEL = "ucsd email";
const NAME_LABEL = "full name";

// The email. Each BODY string is one paragraph.
const BODY = [
  "Thanks for applying! Your application is in.",
  "I'll be in touch about next steps. If you have questions in the meantime, just reply to this email.",
];
const SIGNATURE = ["James", "SIC"];
const SITE = "https://startupincubatorsd.com";

// To preview the email: pick sendTestEmail in the editor's function menu and
// click Run. It sends to the account running the script (or TEST_TO if set).
const TEST_TO = "";
const TEST_NAME = "Alex";

function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty("CONFIRM_KEY");
  if (!key) return reply_("not configured");
  // The key comes as the URL's last part (<web app URL>/<key>, Apps Script's
  // pathInfo) because Tally's webhook field won't take "?". ?key= also works.
  const given = (e && e.pathInfo) || (e && e.parameter && e.parameter.key);
  if (typeof given !== "string" || given !== key) return reply_("bad key");

  let payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_("bad json");
  }
  const data = (payload && payload.data) || {};
  if (data.formId !== FORM_ID) return reply_("other form");
  const fields = Array.isArray(data.fields) ? data.fields : [];
  const to = applicantEmail_(fields);
  if (!to) return reply_("no email");

  // Tally retries a delivery it thinks failed; remember what was sent.
  const id = String(data.submissionId || data.responseId || payload.eventId || "");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const seen = "sent:" + id;
    if (id && props.getProperty(seen)) return reply_("already sent");
    send_(to, firstName_(fields));
    if (id) props.setProperty(seen, new Date().toISOString());
  } finally {
    lock.releaseLock();
  }
  return reply_("sent");
}

function sendTestEmail() {
  send_(TEST_TO || Session.getEffectiveUser().getEmail(), TEST_NAME);
}

// Sends both versions: mail apps show the HTML one, so lines wrap naturally
// (Gmail hard-wraps plain text at about 70 characters).
function send_(to, first) {
  GmailApp.sendEmail(to, SUBJECT, emailText_(first), { htmlBody: emailHtml_(first) });
}

function reply_(result) {
  return ContentService.createTextOutput(JSON.stringify({ result: result })).setMimeType(ContentService.MimeType.JSON);
}

function applicantEmail_(fields) {
  const emails = fields.filter((f) => f && f.type === "INPUT_EMAIL" && typeof f.value === "string");
  const labelled = emails.find((f) => String(f.label || "").trim().toLowerCase() === APPLICANT_EMAIL_LABEL);
  const email = ((labelled || emails[0] || {}).value || "").trim();
  return /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email) && email.length <= 254 ? email : null;
}

function firstName_(fields) {
  const f = fields.find((x) => x && String(x.label || "").trim().toLowerCase() === NAME_LABEL);
  const name = f && typeof f.value === "string" ? f.value.trim().split(/\s+/)[0] : "";
  return name.replace(/[^\p{L}\p{M}'’.-]/gu, "").slice(0, 40);
}

function greeting_(first) {
  return first ? "Hi " + first + "," : "Hi,";
}

function emailText_(first) {
  return [greeting_(first), BODY.join("\n\n"), SIGNATURE.concat(SITE).join("\n")].join("\n\n");
}

function emailHtml_(first) {
  const p = (s) => "<p>" + s + "</p>";
  const link = '<a href="' + SITE + '">' + esc_(SITE.replace(/^https?:\/\//, "")) + "</a>";
  return [p(esc_(greeting_(first)))]
    .concat(BODY.map((s) => p(esc_(s))))
    .concat(p(SIGNATURE.map(esc_).concat(link).join("<br>")))
    .join("");
}

function esc_(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
