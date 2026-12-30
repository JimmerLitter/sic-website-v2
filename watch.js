// Sentry: tells us when a page breaks. Every page loads this first in <head>, without `defer`, so it
// also sees errors in the scripts below it. Sentry's own code downloads only after something breaks.
// The key in the DSN is public by design: it can send errors and can't read anything.
(function () {
  // Only the real site reports: not previews, local copies or other people's deploys.
  const HOSTS = ["startupincubatorsd.com", "www.startupincubatorsd.com", "sic-website-v2.vercel.app"];
  if (!HOSTS.includes(location.hostname)) return;

  const waiting = [];
  function onBreak(e) {
    const error = e.error || e.reason;
    if (!error) return; // another site's script: the browser hides the details
    waiting.push(error);
    if (waiting.length === 1) loadSentry();
  }
  addEventListener("error", onBreak);
  addEventListener("unhandledrejection", onBreak);

  function loadSentry() {
    const s = document.createElement("script");
    // Pinned: a new version needs its new hash too (docs.sentry.io/platforms/javascript/install/loader).
    s.src = "https://browser.sentry-cdn.com/11.30.0/bundle.min.js";
    s.integrity = "sha384-ROyaPPtQdDprb0gT8ICw+C29QE0AlkGQsI23WU9s1DP7hTusWkOJjpF07+r+uR59";
    s.crossOrigin = "anonymous";
    s.onload = start;
    document.head.append(s);
  }

  function start() {
    // From here on Sentry catches errors itself.
    removeEventListener("error", onBreak);
    removeEventListener("unhandledrejection", onBreak);
    Sentry.init({
      dsn: "https://30b169c59ddfa855a91987cfa87d84fc@o4512692223148032.ingest.us.sentry.io/4512692255129600",
      environment: "production",
      // Skip errors thrown by visitors' browser extensions.
      allowUrls: HOSTS.map((h) => "//" + h),
      // No IP addresses, cookies, headers or query strings (?lead= can point at one person).
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false, httpBodies: [] },
      beforeSend(event) {
        for (const part of ["message", "exception", "breadcrumbs", "request"]) {
          if (event[part]) event[part] = clean(event[part]);
        }
        return event;
      },
    });
    for (const error of waiting) Sentry.captureException(error, { mechanism: { type: "watch", handled: false } });
  }

  // Error text can quote a link or an address.
  function clean(value) {
    return JSON.parse(
      JSON.stringify(value)
        .replace(/([?&]lead=)[^&#"\\\s]*/gi, "$1hidden")
        .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/gi, "[email]"),
    );
  }
})();
