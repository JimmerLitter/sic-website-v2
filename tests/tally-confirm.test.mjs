// Run from the repo root: node --test tests/*.test.mjs
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { pathToFileURL } from "node:url";

const modUrl = process.env.TALLY_CONFIRM_PATH
  ? pathToFileURL(process.env.TALLY_CONFIRM_PATH).href
  : new URL("../api/tally-confirm.js", import.meta.url).href;
const { POST } = await import(modUrl);

const SECRET = "test-signing-secret";
let calls;

beforeEach(() => {
  process.env.RESEND_API_KEY = "re_test";
  process.env.TALLY_SIGNING_SECRET = SECRET;
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
  };
});

function payload(overrides = {}) {
  return {
    eventId: "evt_1",
    eventType: "FORM_RESPONSE",
    data: {
      submissionId: "sub_123",
      responseId: "resp_123",
      formId: "Dq157E",
      formName: "/goal v1",
      fields: [
        { key: "question_a", label: "Full name", type: "INPUT_TEXT", value: "Ada Lovelace" },
        { key: "question_b", label: "UCSD email", type: "INPUT_EMAIL", value: "ada@ucsd.edu" },
        { key: "question_c", label: "Reference 1: email", type: "INPUT_EMAIL", value: "ref1@example.com" },
        { key: "question_d", label: "Reference 2: email", type: "INPUT_EMAIL", value: "ref2@example.com" },
      ],
      ...overrides,
    },
  };
}

function req(body, { sign = true, secret = SECRET } = {}) {
  const raw = JSON.stringify(body);
  const headers = { "content-type": "application/json" };
  if (sign) headers["tally-signature"] = createHmac("sha256", secret).update(raw).digest("base64");
  return new Request("https://example.test/api/tally-confirm", { method: "POST", headers, body: raw });
}

test("refuses a request with no signature and sends nothing", async () => {
  const res = await POST(req(payload(), { sign: false }));
  assert.equal(res.status, 401);
  assert.equal(calls.length, 0);
});

test("refuses a request signed with the wrong secret", async () => {
  const res = await POST(req(payload(), { secret: "wrong" }));
  assert.equal(res.status, 401);
  assert.equal(calls.length, 0);
});

test("emails the applicant's UCSD address, never the references", async () => {
  const res = await POST(req(payload()));
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  const { url, init, body } = calls[0];
  assert.equal(url, "https://api.resend.com/emails");
  assert.deepEqual(body.to, ["ada@ucsd.edu"]);
  assert.match(body.from, /<james@startupincubatorsd\.com>$/);
  assert.deepEqual(body.bcc, ["james@startupincubatorsd.com"]);
  assert.equal(body.reply_to, undefined);
  assert.match(body.text, /^Hi Ada,/);
  assert.match(body.text, /\nJames\nStartup Incubator Club\n/);
  assert.equal(init.headers["Idempotency-Key"], "tally-sub_123");
  assert.equal(init.headers.Authorization, "Bearer re_test");
});

test("falls back to the first email question when the label changes", async () => {
  const p = payload();
  p.data.fields[1].label = "Your school email";
  await POST(req(p));
  assert.deepEqual(calls[0].body.to, ["ada@ucsd.edu"]);
});

test("ignores other forms", async () => {
  const res = await POST(req(payload({ formId: "OTHER1" })));
  assert.equal(res.status, 200);
  assert.equal(calls.length, 0);
});

test("skips a submission with no usable email", async () => {
  const p = payload();
  p.data.fields = p.data.fields.filter((f) => f.type !== "INPUT_EMAIL");
  const res = await POST(req(p));
  assert.equal(res.status, 200);
  assert.equal(calls.length, 0);
});

test("a Resend failure answers 502 so Tally retries", async () => {
  globalThis.fetch = async () => new Response("{}", { status: 500 });
  const res = await POST(req(payload()));
  assert.equal(res.status, 502);
});

test("answers 500 and sends nothing when the keys are not set", async () => {
  delete process.env.RESEND_API_KEY;
  const res = await POST(req(payload()));
  assert.equal(res.status, 500);
  assert.equal(calls.length, 0);
});

test("a missing name still gets a greeting", async () => {
  const p = payload();
  p.data.fields[0].value = "";
  await POST(req(p));
  assert.match(calls[0].body.text, /^Hi,/);
});
