// Run from the repo root: node --test tests/*.test.mjs
// Loads the Apps Script file with stand-ins for Google's services.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../scripts/apply-confirm.gs", import.meta.url), "utf8");
const KEY = "test-key-123";
let props, sent, gs;

function load() {
  const ctx = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (props.has(k) ? props.get(k) : null),
        setProperty: (k, v) => props.set(k, v),
      }),
    },
    GmailApp: { sendEmail: (to, subject, body, opts) => sent.push({ to, subject, body, opts }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => "james@startupincubatorsd.com" }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (s) => ({ text: s, setMimeType() { return this; } }),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(SOURCE, ctx);
  return ctx;
}

beforeEach(() => {
  props = new Map([["CONFIRM_KEY", KEY]]);
  sent = [];
  gs = load();
});

function payload(overrides = {}) {
  return {
    eventId: "evt_1",
    eventType: "FORM_RESPONSE",
    data: {
      submissionId: "sub_123",
      formId: "Dq157E",
      fields: [
        { key: "q_a", label: "Full name", type: "INPUT_TEXT", value: "Ada Lovelace" },
        { key: "q_b", label: "UCSD email", type: "INPUT_EMAIL", value: "ada@ucsd.edu" },
        { key: "q_c", label: "Reference 1: email", type: "INPUT_EMAIL", value: "ref1@example.com" },
        { key: "q_d", label: "Reference 2: email", type: "INPUT_EMAIL", value: "ref2@example.com" },
      ],
      ...overrides,
    },
  };
}

const post = (body, key = KEY) =>
  JSON.parse(gs.doPost({ parameter: key === null ? {} : { key }, postData: { contents: JSON.stringify(body) } }).text);

test("emails the applicant's UCSD address once, never the references", () => {
  assert.equal(post(payload()).result, "sent");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "ada@ucsd.edu");
  assert.equal(sent[0].subject, "We got your SIC application");
  assert.match(sent[0].body, /^Hi Ada,/);
  assert.match(sent[0].body, /\nJames\nSIC\n/);
});

test("sends an HTML version, so lines don't break mid-sentence and the link reads cleanly", () => {
  post(payload());
  const html = sent[0].opts && sent[0].opts.htmlBody;
  assert.ok(html, "htmlBody is set");
  assert.match(html, /<p>Hi Ada,<\/p>/);
  assert.match(html, /<p>I'll be in touch about next steps\. If you have questions in the meantime, just reply to this email\.<\/p>/);
  assert.match(html, /<a href="https:\/\/startupincubatorsd\.com">startupincubatorsd\.com<\/a>/);
  assert.match(html, /James<br>SIC<br>/);
});

test("sendTestEmail sends the same email to the account running the script, no form needed", () => {
  gs.sendTestEmail();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "james@startupincubatorsd.com");
  assert.equal(sent[0].subject, "We got your SIC application");
  assert.match(sent[0].body, /^Hi Alex,/);
  assert.ok(sent[0].opts.htmlBody);
});

test("refuses a request without the right key", () => {
  assert.equal(post(payload(), "wrong").result, "bad key");
  assert.equal(post(payload(), null).result, "bad key");
  assert.equal(sent.length, 0);
});

// Tally's webhook field won't take a "?", so the key can also be the URL's last
// path segment: <web app URL>/<CONFIRM_KEY>. Apps Script hands that over as pathInfo.
const postPath = (body, pathInfo) =>
  JSON.parse(gs.doPost({ parameter: {}, pathInfo, postData: { contents: JSON.stringify(body) } }).text);

test("accepts the key as the last part of the URL", () => {
  assert.equal(postPath(payload(), KEY).result, "sent");
  assert.equal(sent.length, 1);
});

test("refuses a wrong key in the URL path", () => {
  assert.equal(postPath(payload(), "wrong").result, "bad key");
  assert.equal(postPath(payload(), KEY + "/extra").result, "bad key");
  assert.equal(postPath(payload(), "").result, "bad key");
  assert.equal(sent.length, 0);
});

test("sends nothing until CONFIRM_KEY is set", () => {
  props.delete("CONFIRM_KEY");
  assert.equal(post(payload(), "").result, "not configured");
  assert.equal(sent.length, 0);
});

test("a retried delivery of the same application is not sent twice", () => {
  post(payload());
  assert.equal(post(payload()).result, "already sent");
  assert.equal(sent.length, 1);
});

test("ignores other forms", () => {
  assert.equal(post(payload({ formId: "OTHER1" })).result, "other form");
  assert.equal(sent.length, 0);
});

test("falls back to the first email question when the label changes", () => {
  const p = payload();
  p.data.fields[1].label = "Your school email";
  post(p);
  assert.equal(sent[0].to, "ada@ucsd.edu");
});

test("skips a submission with no usable email", () => {
  const p = payload();
  p.data.fields = p.data.fields.filter((f) => f.type !== "INPUT_EMAIL");
  assert.equal(post(p).result, "no email");
  assert.equal(sent.length, 0);
});

test("a missing name still gets a greeting", () => {
  const p = payload();
  p.data.fields[0].value = "";
  post(p);
  assert.match(sent[0].body, /^Hi,/);
});

test("bad JSON is refused", () => {
  const out = JSON.parse(gs.doPost({ parameter: { key: KEY }, postData: { contents: "{nope" } }).text);
  assert.equal(out.result, "bad json");
  assert.equal(sent.length, 0);
});
