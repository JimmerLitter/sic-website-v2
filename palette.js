// The panel for trying designs and colors on the real pages. colors.js loads it only when ?colors is
// in the address. Nothing here changes the site for anyone else: to keep a set, copy it into the
// list at the top of term.css. The lettered designs are in looks.css.
(function () {
  const DESIGNS = [
    ["dark", "Current site"], ["light", "Current site, light"], ["A", "A. White"], ["B", "B. Calm dark"],
    ["C", "C. Blue ink on white"], ["D", "D. Solid orange"], ["E", "E. Calm dark home, white inside"],
  ];
  const NAMES = [["bg", "Background"], ["text", "Text"], ["accent", "Accent"]];
  // Its own plain colors, so a bad pick can't make the panel itself unreadable.
  const style = document.createElement("style");
  style.textContent = `
    .pal { position: fixed; z-index: 50; top: 48px; right: 14px; width: 232px; padding: 10px 12px; background: #fff; color: #111;
      border: 1px solid #777; font: 12px/1.5 system-ui, sans-serif; }
    .pal summary { cursor: pointer; font-weight: 600; }
    .pal fieldset { margin: 8px 0; padding: 0 0 8px; border: 0; border-bottom: 1px solid #ccc; }
    .pal legend { padding: 0; }
    .pal .design { margin: 0; padding: 4px 6px; cursor: pointer; }
    .pal .design:hover { background: #eee; }
    .pal .design:has(:checked) { background: #111; color: #fff; }
    .pal .design input { width: auto; height: auto; margin: 0; accent-color: #888; }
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
  // Folded up on phones, where it would cover the page. It stays how you leave it.
  let saved = null;
  try { saved = sessionStorage.getItem("sic-panel"); } catch {}
  box.open = saved ? saved === "open" : innerWidth > 700;
  box.addEventListener("toggle", () => { try { sessionStorage.setItem("sic-panel", box.open ? "open" : "shut"); } catch {} });
  const title = el("summary");
  box.append(title);

  const list = el("fieldset"), radios = {};
  list.append(el("legend", "Arrow keys flip through them"));
  for (const [name, label] of DESIGNS) {
    const row = el("label", "", "design"), input = el("input");
    input.type = "radio";
    input.name = "design";
    input.addEventListener("change", () => SICColors.choose(name));
    row.append(input, el("span", label));
    list.append(row);
    radios[name] = input;
  }
  // The colors are folded away, so the panel stays short and the page stays in view.
  const tweak = el("details");
  tweak.append(el("summary", "Change its colors"));
  box.append(list, tweak);
  const rows = {};
  for (const [name, label] of NAMES) {
    const row = el("label"), input = el("input"), code = el("code");
    input.type = "color";
    input.addEventListener("input", () => SICColors.try(name, input.value.toUpperCase()));
    row.append(el("span", label), code, input);
    tweak.append(row);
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
  checks.forEach(([, , p]) => tweak.append(p));

  const chosen = () => DESIGNS.find(([n]) => n === (SICColors.pick || SICColors.mode));
  const copy = el("button", "Copy colors"), reset = el("button", "Undo changes");
  copy.addEventListener("click", async () => {
    // E is two designs: say which one this page is showing.
    const part = SICColors.pick === "E" ? ` (${SICColors.showing === "B" ? "home" : "inside pages"})` : "";
    const text = `${chosen()[1]}${part}: ${NAMES.map(([n]) => `${n} ${now(n)}`).join(", ")}`;
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; }
    catch { prompt("Copy this:", text); }
    setTimeout(() => { copy.textContent = "Copy colors"; }, 1500);
  });
  reset.addEventListener("click", SICColors.reset);
  const buttons = el("div");
  buttons.append(copy, reset);
  tweak.append(buttons);

  function update() {
    title.textContent = `Design: ${chosen()[1]}`;
    radios[chosen()[0]].checked = true;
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
