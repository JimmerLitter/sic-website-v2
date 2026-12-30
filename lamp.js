// PostHog: visits, clicks, page speed and finished applications. Every page loads this in <head>.
// The token below is the public, send-only kind that PostHog puts in every site's page source.
// It can't read any data, so it's fine in this public repo.
(function () {
  // Only the real site sends data: not previews, local copies or other people's deploys.
  const HOSTS = ["startupincubatorsd.com", "www.startupincubatorsd.com", "sic-website-v2.vercel.app"];
  if (!HOSTS.includes(location.hostname)) return;

  // PostHog's own loader, copied as is from posthog.com/docs/web-analytics/installation/html-snippet
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

  // Links can carry ?lead=..., which may point at one person. Blank it out of everything sent.
  // ?scout=... stays, so visits can be counted per scout.
  function hideLead(props) {
    return props && JSON.parse(JSON.stringify(props).replace(/([?&]lead=)[^&#"\\]*/gi, "$1hidden"));
  }

  posthog.init("phc_sHuQoKD53BnSu8gmephZkumco9ZwyhiZDtXsRG5ZxgHw", {
    // /lamp on this site forwards to PostHog (rewrites in vercel.json), so ad blockers don't drop it.
    api_host: "/lamp",
    ui_host: "https://us.posthog.com",
    defaults: "2026-08-30",
    capture_performance: { web_vitals: true },
    before_send(event) {
      if (!event) return event;
      event.properties = hideLead(event.properties);
      event.$set = hideLead(event.$set);
      event.$set_once = hideLead(event.$set_once);
      return event;
    },
  });

  // Tally tells the page when the application is sent. Count it, and send none of the answers.
  addEventListener("message", (e) => {
    if (e.origin !== "https://tally.so" || typeof e.data !== "string") return;
    let name;
    try { name = JSON.parse(e.data).event; } catch { return; }
    if (name === "Tally.FormSubmitted") posthog.capture("application_submitted");
  });
})();
