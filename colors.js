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

  // ?colors opens the panel for trying colors (palette.js). What's picked there shows only in this
  // browser, and only while ?colors is in the address.
  const trying = new URLSearchParams(location.search).has("colors");
  function readTried() {
    let saved = null;
    try { saved = JSON.parse(read("sic-palette")); } catch {}
    const tried = { dark: {}, light: {} };
    for (const m of ["dark", "light"]) {
      for (const name of MAIN) {
        const v = saved && saved[m] && saved[m][name];
        if (/^#[0-9a-f]{6}$/i.test(v)) tried[m][name] = v;
      }
    }
    return tried;
  }

  let mode, tried;
  function load() {
    mode = read("sic-mode") === "light" ? "light" : "dark";
    tried = trying ? readTried() : { dark: {}, light: {} };
  }

  function show() {
    root.dataset.mode = mode;
    for (const name of MAIN) {
      if (tried[mode][name]) root.style.setProperty("--" + name, tried[mode][name]);
      else root.style.removeProperty("--" + name);
    }
    if (button) {
      const other = mode === "dark" ? "light" : "dark";
      button.querySelector(".in").textContent = other;
      button.setAttribute("aria-label", `Switch to ${other} mode`);
    }
    changed.forEach((fn) => fn());
  }

  window.SICColors = {
    get mode() { return mode; },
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
    // For the panel: set one main color in the mode that's showing, or go back to the site's own.
    try(name, hex) { tried[mode][name] = hex; write("sic-palette", JSON.stringify(tried)); show(); },
    reset() { tried = { dark: {}, light: {} }; write("sic-palette", JSON.stringify(tried)); show(); },
  };

  load();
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
