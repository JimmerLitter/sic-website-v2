// Light or dark mode, and the [light] / [dark] button in the title bar.
// Every page loads this in <head> without `defer`, so a page never flashes in the wrong colors.
// The colors themselves are the list at the top of term.css.
(function () {
  const root = document.documentElement;
  const MAIN = ["bg", "text", "accent"];
  const changed = [];
  let button = null;

  // Storage can be blocked (private windows, strict settings): the switch still works, it just isn't remembered.
  function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch {} }

  // ?colors opens the panel for trying designs and colors (palette.js). What's picked there shows only
  // in this browser, and only while ?colors is in the address.
  const trying = new URLSearchParams(location.search).has("colors");
  // The designs in looks.css, and whether each has a dark page. E is B on the home page, A elsewhere.
  const LOOKS = { A: "light", B: "dark", C: "light", D: "light" };
  const atHome = /\/(index(\.html)?)?$/.test(location.pathname);
  const noneTried = () => ({ dark: {}, light: {}, A: {}, B: {}, C: {}, D: {} });
  function readTried() {
    let saved = null;
    try { saved = JSON.parse(read("sic-palette")); } catch {}
    const tried = noneTried();
    for (const set of Object.keys(tried)) {
      for (const name of MAIN) {
        const v = saved && saved[set] && saved[set][name];
        if (/^#[0-9a-f]{6}$/i.test(v)) tried[set][name] = v;
      }
    }
    return tried;
  }

  // mode: what [light] / [dark] is set to. pick: the design chosen in the panel, "" for the site's own.
  let mode, pick, tried;
  function load() {
    mode = read("sic-mode") === "light" ? "light" : "dark";
    const saved = trying ? read("sic-look") : null;
    pick = saved === "E" || Object.hasOwn(LOOKS, saved || "") ? saved : "";
    tried = trying ? readTried() : noneTried();
  }
  const look = () => (pick === "E" ? (atHome ? "B" : "A") : pick); // the one on this page
  const showing = () => look() || mode;                             // whose three main colors these are

  function show() {
    root.dataset.mode = LOOKS[look()] || mode;
    if (look()) root.dataset.look = look();
    else delete root.dataset.look;
    for (const name of MAIN) {
      if (tried[showing()][name]) root.style.setProperty("--" + name, tried[showing()][name]);
      else root.style.removeProperty("--" + name);
    }
    if (button) {
      button.hidden = !!pick; // each design to try is one look, with no other mode to switch to
      const other = mode === "dark" ? "light" : "dark";
      button.querySelector(".in").textContent = other;
      button.setAttribute("aria-label", `Switch to ${other} mode`);
    }
    changed.forEach((fn) => fn());
  }

  window.SICColors = {
    get mode() { return mode; },
    get pick() { return pick; },
    get showing() { return showing(); },
    toggle() {
      mode = mode === "dark" ? "light" : "dark";
      write("sic-mode", mode);
      show();
    },
    // Run fn whenever the colors change.
    onChange(fn) { changed.push(fn); },
    // A color from the list as [r, g, b], 0 to 255, for code that draws with numbers.
    rgb(name) {
      const probe = document.createElement("i");
      probe.style.color = `var(${name})`;
      // Any kind of color comes out as plain sRGB numbers, in browsers that can convert it.
      if (CSS.supports("color", "color(from red srgb r g b)")) probe.style.color = `color(from var(${name}) srgb r g b)`;
      root.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      const scale = color.startsWith("rgb") ? 1 : 255; // rgb() counts to 255, color(srgb ...) to 1
      return color.match(/-?[\d.]+(?:e-?\d+)?/g).slice(0, 3).map((v) => Math.max(0, Math.min(255, v * scale)));
    },
    // For the panel: choose a design ("dark" and "light" are the site's own), set one main color of
    // the one that's showing, or undo the colors set on it.
    choose(name) {
      pick = name === "dark" || name === "light" ? "" : name;
      if (!pick) { mode = name; write("sic-mode", mode); }
      write("sic-look", pick);
      show();
    },
    try(name, hex) { tried[showing()][name] = hex; write("sic-palette", JSON.stringify(tried)); show(); },
    reset() { tried[showing()] = {}; write("sic-palette", JSON.stringify(tried)); show(); },
  };

  load();
  if (trying) {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "looks.css";
    css.setAttribute("blocking", "render"); // no flash of the site's own colors first
    css.onload = show; // code that draws with numbers reads the colors again
    document.head.append(css);
  }
  show();

  addEventListener("DOMContentLoaded", () => {
    const slot = document.querySelector(".bar .mode");
    if (slot) {
      button = document.createElement("button");
      button.className = "btn";
      button.type = "button";
      const word = document.createElement("span");
      word.className = "in";
      button.append("[", word, "]");
      button.addEventListener("click", SICColors.toggle);
      slot.append(button);
      show();
    }
    if (trying) {
      const s = document.createElement("script");
      s.src = "palette.js";
      document.head.append(s);
    }
  });
  // The Back button can bring a page back exactly as it was left: catch up with a switch made since.
  addEventListener("pageshow", (e) => { if (e.persisted) { load(); show(); } });
})();
