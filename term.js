// The prompt every page shares: type a command, get output, go places.
// Each page calls SICTerm({ page }) and can add or override commands, or allow `only` some.
(function () {
  const PAGES = { "/home": "index.html", "/info": "info.html", "/apply": "apply.html" };
  const CONTACT = "mailto:james@startupincubatorsd.com";
  const HELP = [
    "/apply     apply to the pilot",
    "/info      what the program is",
    "/mission   what we're for",
    "/partners  who we work with",
    "/history   how SIC started",
    "/talent    work at a startup",
    "/home      back to the light",
    "/contact   email us",
    "/goal      the rule",
    "/clear     clear the screen",
  ];
  // What these commands print, one string per line. Placeholders until the real text is in.
  const TEXT = {
    "/mission": ["mission: coming soon."],
    "/partners": ["partners: coming soon."],
    "/history": ["history: coming soon."],
  };
  // Where /talent goes: the job board. Empty prints "coming soon." instead.
  const TALENT_URL = "";

  window.SICTerm = function (opts) {
    const here = opts.page; // "/home", "/info" or "/apply"
    const form = document.getElementById("prompt");
    const input = document.getElementById("in");
    const log = document.getElementById("log");
    const maxLines = opts.maxLines || 24;
    let busy = false;

    // Output goes in with textContent only: what people type is never treated as HTML.
    function line(cls, text) {
      const el = document.createElement("div");
      el.className = cls;
      if (cls === "turn") {
        const ps = document.createElement("span");
        ps.className = "ps";
        ps.textContent = ">";
        el.append(ps, " " + text);
      } else {
        el.textContent = text;
      }
      log.append(el);
      while (log.children.length > maxLines) log.firstElementChild.remove();
    }
    const say = (...lines) => lines.forEach((t) => line("sys", t));

    function go(url) {
      say("opening " + url.replace(/^mailto:/, "").replace(/\?.*$/, "") + " ...");
      setTimeout(() => { location.href = url; }, 300);
    }
    // Keep any ?scout=... referral as people move between pages.
    const open = (cmd) => () => (cmd === here ? say("you're already here.") : go(PAGES[cmd] + location.search));

    const commands = Object.assign({
      "/help": () => say(HELP.join("\n")), // one block, so the list stays tight
      "/home": open("/home"),
      "/exit": open("/home"),
      "/info": open("/info"),
      "/apply": open("/apply"),
      "/contact": () => go(CONTACT),
      "/goal": () => say("don't stop until you've escaped."),
      "/clear": () => { log.textContent = ""; },
      "/talent": () => (TALENT_URL ? go(TALENT_URL) : say("talent: coming soon.")),
    }, Object.fromEntries(Object.entries(TEXT).map(([cmd, lines]) => [cmd, () => say(...lines)])), opts.commands || {});

    function run(raw) {
      if (busy || !raw) return;
      const cmd = (raw.startsWith("/") ? raw : "/" + raw).toLowerCase().split(/\s+/)[0];
      line("turn", raw);
      // A page can limit its prompt to a few commands (home only takes /info).
      if (opts.only && !opts.only.includes(cmd)) say("type " + opts.only.join(" or ") + " to start.");
      else if (commands[cmd]) commands[cmd]();
      else say("unknown command: " + raw, "try /help");
      if (opts.afterCommand) opts.afterCommand(cmd);
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (busy) return;
      const raw = input.value.trim();
      input.value = "";
      run(raw);
    });

    // Buttons like [/help] run their command as if it were typed.
    document.querySelectorAll("button[data-cmd]").forEach((b) => {
      b.addEventListener("click", () => run(b.dataset.cmd));
    });

    return {
      say,
      line,
      input,
      run,
      setBusy(v) { busy = v; },
    };
  };

  // ---- ASCII drawing ----
  // Boxes (data-frame) and rules (data-rule) are drawn in characters, sized to their
  // element in whole characters and redrawn whenever it changes size.
  const widths = new Map();
  function charWidth(el) {
    const cs = getComputedStyle(el);
    const key = cs.fontSize + "|" + cs.fontFamily + "|" + cs.fontWeight;
    if (!widths.has(key)) {
      const probe = document.createElement("span");
      probe.textContent = "0".repeat(100);
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font:inherit";
      el.append(probe);
      widths.set(key, probe.getBoundingClientRect().width / 100);
      probe.remove();
    }
    return widths.get(key);
  }

  const redraws = [];
  function watch(el, draw) {
    redraws.push(draw);
    if (window.ResizeObserver) new ResizeObserver(draw).observe(el);
    else addEventListener("resize", draw);
    draw();
  }

  // +-----+
  // |     |   data-frame="shadow" adds a drop shadow one row down, one column right.
  // +-----+
  function frame(host) {
    const box = document.createElement("pre");
    box.className = "frame";
    box.setAttribute("aria-hidden", "true");
    host.prepend(box);
    let shade = null;
    if (host.dataset.frame === "shadow") {
      shade = document.createElement("pre");
      shade.className = "frame frame-shadow";
      shade.setAttribute("aria-hidden", "true");
      host.prepend(shade);
    }
    watch(host, () => {
      const cw = charWidth(box);
      const lh = parseFloat(getComputedStyle(box).lineHeight);
      const cols = Math.max(2, Math.floor(host.offsetWidth / cw));
      const rows = Math.max(2, Math.round(host.offsetHeight / lh));
      const edge = "+" + "-".repeat(cols - 2) + "+";
      const side = "|" + " ".repeat(cols - 2) + "|";
      box.textContent = [edge, ...Array(rows - 2).fill(side), edge].join("\n");
      if (shade) {
        const blank = " ".repeat(cols);
        const lines = [blank];
        for (let r = 1; r < rows; r++) lines.push(blank + ":");
        lines.push(" " + ":".repeat(cols));
        shade.textContent = lines.join("\n");
      }
    });
  }

  // -------- a full-width dashed line
  function rule(el) {
    el.setAttribute("aria-hidden", "true");
    watch(el, () => { el.textContent = "-".repeat(Math.floor(el.offsetWidth / charWidth(el))); });
  }

  // Links between the site's own pages keep any ?scout=... referral.
  if (location.search) {
    document.querySelectorAll('a.btn[href$=".html"]').forEach((a) => {
      a.setAttribute("href", a.getAttribute("href") + location.search);
    });
  }

  document.querySelectorAll("[data-frame]").forEach(frame);
  document.querySelectorAll("[data-rule]").forEach(rule);
  // Character widths change once the web font arrives: measure again and redraw.
  if (document.fonts) document.fonts.ready.then(() => { widths.clear(); redraws.forEach((d) => d()); });
})();
