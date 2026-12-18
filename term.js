// The prompt every page shares: type a command, get output, go places.
// Each page calls SICTerm({ page }) and can add or override commands.
(function () {
  const PAGES = { "/home": "index.html", "/info": "info.html", "/apply": "apply.html" };
  const CONTACT = "mailto:james@startupincubatorsd.com";
  const HELP = [
    "/apply     apply to the pilot",
    "/info      what the program is",
    "/home      back to the light",
    "/contact   email us",
    "/goal      the rule",
    "/clear     clear the screen",
  ];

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
      "/help": () => say(...HELP),
      "/home": open("/home"),
      "/exit": open("/home"),
      "/info": open("/info"),
      "/apply": open("/apply"),
      "/contact": () => go(CONTACT),
      "/goal": () => say("don't stop until you've escaped."),
      "/clear": () => { log.textContent = ""; },
    }, opts.commands || {});

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (busy) return;
      const raw = input.value.trim();
      input.value = "";
      if (!raw) return;
      const cmd = (raw.startsWith("/") ? raw : "/" + raw).toLowerCase().split(/\s+/)[0];
      line("turn", raw);
      if (commands[cmd]) commands[cmd]();
      else say("unknown command: " + raw, "try /help");
      if (opts.afterCommand) opts.afterCommand(cmd);
    });

    return {
      say,
      line,
      input,
      setBusy(v) { busy = v; },
    };
  };
})();
