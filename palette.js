// The panel for trying colors on the real pages. colors.js loads it only when ?colors is in the
// address. Nothing here changes the site for anyone else: to keep a set, copy it into the list at
// the top of term.css.
(function () {
  const NAMES = [["bg", "Background"], ["text", "Text"], ["accent", "Accent"]];
  // Its own plain colors, so a bad pick can't make the panel itself unreadable.
  const style = document.createElement("style");
  style.textContent = `
    .pal { position: fixed; z-index: 50; top: 48px; right: 14px; width: 232px; padding: 10px 12px; background: #fff; color: #111;
      border: 1px solid #777; font: 12px/1.5 system-ui, sans-serif; }
    .pal summary { cursor: pointer; font-weight: 600; }
    .pal label { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
    .pal label span { flex: 1; }
    .pal input { width: 40px; height: 26px; padding: 0; border: 1px solid #777; background: none; cursor: pointer; }
    .pal code { width: 58px; font: 12px ui-monospace, Consolas, monospace; }
    .pal p { margin: 10px 0 0; }
    .pal .bad { color: #b00020; font-weight: 600; }
    .pal div { display: flex; gap: 6px; margin-top: 10px; }
    .pal button { flex: 1; padding: 6px 4px; font: inherit; color: #111; background: #eee; border: 1px solid #777; cursor: pointer; }
    .pal :focus-visible { outline: 2px solid #1a5fd0; outline-offset: 1px; }`;
  document.head.append(style);

  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text || "", className: cls || "" });
  const now = (name) => getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim().toUpperCase();

  const box = el("details", "", "pal");
  box.open = true;
  const title = el("summary");
  box.append(title);
  const rows = {};
  for (const [name, label] of NAMES) {
    const row = el("label"), input = el("input"), code = el("code");
    input.type = "color";
    input.addEventListener("input", () => SICColors.try(name, input.value.toUpperCase()));
    row.append(el("span", label), code, input);
    box.append(row);
    rows[name] = { input, code };
  }

  // WCAG contrast: body text needs 4.5 to read comfortably.
  function contrast(a, b) {
    const lum = (c) => SICColors.rgb("--" + c)
      .map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }
  const checks = [["Text", "text", el("p")], ["Accent", "accent", el("p")]];
  checks.forEach(([, , p]) => box.append(p));

  const copy = el("button", "Copy colors"), reset = el("button", "Reset"), other = el("button");
  copy.addEventListener("click", async () => {
    const read = () => NAMES.map(([n]) => `${n} ${now(n)}`).join(", ");
    const lines = [`${SICColors.mode}: ${read()}`];
    SICColors.toggle(); // read the other mode's colors too, then come straight back
    lines.push(`${SICColors.mode}: ${read()}`);
    SICColors.toggle();
    const text = lines.sort().join("\n");
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; }
    catch { prompt("Copy these:", text); }
    setTimeout(() => { copy.textContent = "Copy colors"; }, 1500);
  });
  reset.addEventListener("click", SICColors.reset);
  other.addEventListener("click", SICColors.toggle);
  const buttons = el("div"), last = el("div");
  buttons.append(copy, reset);
  last.append(other);
  box.append(buttons, last);

  function update() {
    title.textContent = `Colors, ${SICColors.mode} mode`;
    other.textContent = `Edit ${SICColors.mode === "dark" ? "light" : "dark"} mode`;
    for (const [name] of NAMES) {
      rows[name].input.value = now(name).toLowerCase();
      rows[name].code.textContent = now(name);
    }
    for (const [label, name, p] of checks) {
      const c = contrast(name, "bg"), ok = c >= 4.5;
      p.className = ok ? "" : "bad";
      p.textContent = `${label} on background: ${c.toFixed(1)} ${ok ? "(reads fine)" : "(hard to read, aim for 4.5)"}`;
    }
  }
  SICColors.onChange(update);
  document.body.append(box);
  update();
})();
