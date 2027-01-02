// Keeps every color in the list at the top of term.css, so one edit there recolors the whole site.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8");
const pages = readdirSync(root).filter((f) => f.endsWith(".html"));
const RAW = /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?=\s*[;,)])|\b(?:rgba?|hsla?)\(\s*\d/gi;

test("no color is written outside the list in term.css", () => {
  const css = read("term.css").replace(/\r\n/g, "\n");
  const end = css.indexOf("END OF COLORS");
  assert.ok(end > 0, "term.css still marks where the list ends");
  assert.deepEqual(css.slice(end).match(RAW), null, "term.css, below the list");
  for (const page of pages) {
    // The mesh over the info text is a mask pattern, drawn in plain black.
    const html = read(page).replace(/linear-gradient\([^)]*#000[^)]*\)/g, "");
    assert.deepEqual(html.match(RAW), null, page);
  }
});

test("each mode sets the three main colors as #RRGGBB, which the ?colors panel needs", () => {
  const css = read("term.css");
  const dark = css.slice(css.indexOf(":root {"), css.indexOf(':root[data-mode="light"]'));
  const light = css.slice(css.indexOf(':root[data-mode="light"]'), css.indexOf("both modes"));
  for (const block of [dark, light]) {
    for (const name of ["bg", "text", "accent"]) assert.match(block, new RegExp(`--${name}:\\s*#[0-9A-Fa-f]{6};`));
  }
});

test("every page can switch modes, and picks its mode before it's drawn", () => {
  for (const page of pages) {
    const html = read(page);
    const script = html.indexOf('<script src="colors.js"></script>');
    assert.ok(script > 0 && script < html.indexOf('href="term.css"'), `${page} loads colors.js before term.css`);
    assert.match(html, /<span class="mode"><\/span>/, `${page} has a place for the [light] button`);
  }
});
