// The prompt every page shares: type a command, get output, go places.
// Each page calls SICTerm({ page }) and can add or override commands, or allow `only` some.
(function () {
  const PAGES = { "/home": "index.html", "/info": "info.html", "/apply": "apply.html", "/resources": "resources.html" };
  const CONTACT = "mailto:james@startupincubatorsd.com";
  const HELP = [
    "/apply        apply to the pilot",
    "/info         what the program is",
    "/mission      what we're for",
    "/connections  who we work with",
    "/history      how SIC started",
    "/talent       work at a startup",
    "/resources    credits and perks for founders",
    "/home         back to the light",
    "/contact      email us",
    "/goal         the rule",
    "/clear        clear the screen",
  ];
  // What these commands print. Each string is its own output line (long ones wrap).
  // A list of [label, text] pairs prints as two columns; text that wraps stays in its column.
  const TEXT = {
    "/mission": [
      "Our mission is to make San Diego the startup hub it should be. That means getting investors and builders to pay attention to San Diego. Right now we do it two ways: getting UCSD students jobs at top startups, and getting UCSD student founders funded.",
    ],
    "/connections": [
      "We work with 4 groups:",
      [
        ["credits:", "Exa, PostHog, LiveKit, Deepgram"],
        ["speakers:", "YPO, EvoNexus, TiE"],
        ["VCs:", "Keshif Ventures, Harpoon Ventures, Entrepreneur First, Mucker Capital, and more"],
        ["hiring:", "startups that hire SIC students (see /talent)"],
      ],
    ],
    "/history": [
      "SIC started in winter quarter 2026 as an informal group of UCSD founders building ambitious startups. In spring 2026 it became a formal cohort: a lightweight, YC-style program.",
      "Along the way we ran 3 hackathons for founders, led a campaign to save our campus makerspace from funding cuts, and introduced promising founders to the VC firms we work with.",
      "So far, 5 founders in our network have raised pre-seed checks with SIC's help, $1M in total.",
    ],
    "/talent": [
      "We place students in internships at dozens of startups.",
      "How it works: you do a work trial and an interview with the SIC team. If it goes well, we send your profile to our partner startups and look for a match.",
    ],
  };
  // The job board, linked under /talent. Empty prints "job board: coming soon." instead.
  const TALENT_URL = "";

  window.SICTerm = function (opts) {
    const here = opts.page; // "/home", "/info", "/apply" or "/resources"
    const form = document.getElementById("prompt");
    const input = document.getElementById("in");
    const log = document.getElementById("log");
    const maxLines = opts.maxLines || 24;
    let busy = false;

    // Output goes in with textContent only: what people type is never treated as HTML.
    function add(el) {
      log.append(el);
      while (log.children.length > maxLines) log.firstElementChild.remove();
    }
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
      add(el);
    }
    // One reply per say(): a string is a paragraph, a list of [label, text] pairs is two
    // columns, and { label, link } is a link. A page can restyle replies with onOutput.
    function piece(item) {
      const el = document.createElement("div");
      if (typeof item === "string") {
        el.textContent = item; // first: every string has an old built-in .link() method
      } else if (Array.isArray(item)) {
        el.className = "rows";
        item.forEach(([label, text]) => {
          const a = document.createElement("span");
          const b = document.createElement("span");
          a.textContent = label;
          b.textContent = text;
          el.append(a, b);
        });
      } else {
        const a = document.createElement("a");
        a.href = item.link;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = item.link.replace(/^https?:\/\//, "").replace(/\/$/, "");
        el.append(item.label || "", a);
      }
      return el;
    }
    function say(...items) {
      const el = document.createElement("div");
      el.className = "sys";
      items.forEach((item) => el.append(piece(item)));
      add(el);
      if (opts.onOutput) opts.onOutput(el);
    }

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
      "/resources": open("/resources"),
      "/contact": () => go(CONTACT),
      "/goal": () => say("don't stop until you've escaped."),
      "/clear": () => { log.textContent = ""; },
    }, Object.fromEntries(Object.entries(TEXT).map(([cmd, lines]) => [cmd, () => say(...lines)])), {
      "/talent": () => say(...TEXT["/talent"],
        TALENT_URL ? { label: "job board: ", link: TALENT_URL } : "job board: coming soon."),
    }, opts.commands || {});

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
