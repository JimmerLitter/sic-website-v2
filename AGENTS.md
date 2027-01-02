# SIC website: notes for AI coding agents

The Startup Incubator Club (UCSD) site: a terminal-style landing page, a program info page, an application form and a founder perks page. Read this before changing anything.

## Stack and deploy

- Plain static HTML, CSS and vanilla JS. No build step, no framework, no `package.json`, no dependencies. Don't add any.
- Nothing on the site sends email. Applicants' confirmation emails come from a Google Apps Script in James's Gmail; its source is `scripts/apply-confirm.gs` (see "Applicant confirmation email" below).
- Hosted on Vercel. **Every push to `main` deploys to production** (https://sic-website-v2.vercel.app). Work on a branch and open a pull request: Vercel posts a preview link, and James merges once it looks right.
- `vercel.json` turns on `cleanUrls`, so `/info` serves `info.html`, and forwards `/lamp/*` to PostHog (see "Analytics").

## Files

| File | What it is |
| --- | --- |
| `index.html` | Home. A small 3D renderer draws a light bulb in ASCII characters, then types the `/goal` banner and shows the Apply button and tagline. Its prompt accepts only `/info`. |
| `info.html` | Program info. The paragraph in `#copy` "streams" in word by word, and each word glows like a nixie tube. A blurred `<canvas id="light">` paints the glow behind it. |
| `apply.html` | The application: an embedded Tally form (`Dq157E`) inside an ASCII frame. The form's title ("/goal") comes from Tally. |
| `resources.html` | Founder perks: one ASCII-framed card per partner, opened by `/resources`. |
| `term.js` | Shared by every page: the command prompt (`SICTerm`), the `/help` list, the command text, and the ASCII boxes and rules. |
| `term.css` | Shared look: **the list of every colour on the site, at the top**, then the title bar, prompt, output lines, footer. |
| `colors.js` | Light and dark mode, and the `[light]` / `[dark]` button. Loaded early in every page's `<head>`. |
| `palette.js`, `looks.css` | The panel for trying designs and colours, and the lettered designs it offers (A to E). Loaded only when `?colors` is in the address. Once James picks a design, its colours move into `term.css` and `looks.css` goes. |
| `lamp.js` | PostHog analytics, loaded in every page's `<head>`. See "Analytics" below. |
| `watch.js` | Sentry error reports, loaded first in every page's `<head>`. See "Errors" below. |
| `favicon.svg`, `favicon.ico` | The light bulb in the browser tab, a 16x16 pixel drawing. Every page links both; keep the two files matching. |
| `bulb.svg` | The same bulb without its dark tile: the link home in the title bar of every page but home. |
| `scripts/apply-confirm.gs` | Google Apps Script that emails each applicant a confirmation from james@. Runs at script.google.com, not on Vercel. |
| `tests/` | `node --test tests/*.test.mjs`. `.vercelignore` keeps `tests/` and `scripts/` off the live site. |

## Applicant confirmation email

Tally's webhook on the apply form (Integrations, Webhooks) posts every completed application to a Google Apps Script web app that runs in James's Google account, as james@startupincubatorsd.com. The script sends the applicant one short plain-text email from his own Gmail, so it shows in his Sent folder and replies thread normally. The thank-you page promises the email comes from james@.

- It takes the address from the question labelled "UCSD email". The form also asks for reference emails, which must never get it; if that label changes, it falls back to the first email question.
- Apps Script can't read request headers, so it can't check Tally's signature. Instead the webhook URL ends in `?key=<CONFIRM_KEY>`, and the key lives in the script's Script properties (Project Settings), never in this repo. Without `CONFIRM_KEY` it sends nothing.
- It remembers each submission id (Script properties `sent:<id>`), so Tally's retries don't send the email twice.
- The wording and subject are constants at the top of the file. After editing, paste the file into the Apps Script project and deploy a new version (Deploy, Manage deployments, edit, New version). The web app URL stays the same.
- Setup: script.google.com signed in as james@, then New project. Paste the file, set `CONFIRM_KEY`, then Deploy, New deployment, Web app, with Execute as: Me and Who has access: Anyone. Authorize Gmail, then put the web app URL plus `?key=...` in Tally's webhook. Leave Tally's signing secret off.
- Tally's own email to the form owner on each submission is separate and stays on.

## Analytics

`lamp.js` sends visits, clicks, page speed and one custom event, `application_submitted`, to the club's PostHog project (US cloud).

- **A new page needs** `<script src="lamp.js" defer></script>` in its `<head>`, or its visits aren't counted.
- Events go to `/lamp` on our own domain, and the rewrites in `vercel.json` pass them to PostHog, so ad blockers drop fewer. Keep the rewrites in that order (the catch-all last), and keep words like "analytics" or "posthog" out of the path and file name: blockers match them.
- Only the hostnames in `HOSTS` send data, so previews, local copies and other people's deploys stay out of the numbers. Add a new domain there.
- `application_submitted` fires when the Tally form tells the page it was sent. Never add the form's answers, or anything typed into the prompt, to an event.
- `?lead=` values are blanked before anything is sent. `?scout=` is kept, so visits can be counted per scout.
- The `phc_` token is public by design (it can only send events). A PostHog personal API key (`phx_`) is a real secret and must never go in this repo.
- Headless Chrome doesn't send `$pageleave`; check that one in a normal window.

## Errors

`watch.js` tells the club's Sentry (org `startup-incubator-club`, project `sic-website`) when a script on a page breaks.

- **A new page needs** `<script src="watch.js"></script>` right after the viewport `<meta>`. No `defer`: it has to run before the scripts it watches.
- Normal visits download nothing from Sentry. Its code is fetched only after something breaks, pinned to one version and checked by hash. To update it, change the version and the hash together (both are in Sentry's loader docs, "Errors-only Bundle").
- Only the hostnames in `HOSTS` report, the same list as `lamp.js`. Add a new domain to both.
- It sends no IP addresses, cookies or query strings, hides `?lead=` values and emails in error text, and ignores errors from browser extensions. Never add anything typed into the prompt or the form.
- The DSN is public by design (it can only send errors). A Sentry auth token (`sntrys_` or `sntryu_`) is a real secret and must never go in this repo.
- Page speed and visits stay in PostHog, so Sentry's tracing and replay are left out on purpose.

## Common changes

- **Colours:** change them in the list at the top of `term.css`, nowhere else. Each mode has three main ones (`--bg`, `--text`, `--accent`); the quieter greys, the bulb, the glow and the /info words are worked out from them. `node --test tests/*.test.mjs` fails if a page has a colour of its own.
- **Trying colours first:** open any page with `?colors` on the end of its address. The panel switches between the designs and recolours every page, in that browser only, and "Copy colors" gives the values to put in `term.css`.
- **Text for `/mission`, `/connections`, `/history`, `/talent`:** edit `TEXT` near the top of `term.js`. Each string is its own output line. A list of `[label, text]` pairs (like the `/connections` list) prints as two columns, and text that wraps stays in its column.
- **How replies look:** on the info page every reply streams in and glows like the /info paragraph (`onOutput` in `info.html` turns each reply's words into bulbs). Home and apply show plain dim text.
- **The job board link:** set `TALENT_URL` in `term.js`. `/talent` prints its text, then links to it. While it's empty, the last line reads "job board: coming soon.".
- **A new command:** add it to `commands` in `SICTerm` (or to `TEXT` if it only prints), and add a line to `HELP`. Lines in `HELP` are padded so the descriptions line up.
- **The perks on `/resources`:** edit the cards in `resources.html`. They come from James's sheet "SIC Founder Perks and Credits"; list a partner only once its amount is confirmed there. When cards change, update the total and the company count in the intro (the total adds up each card's top dollar amount: $107,650 on 2026-12-30, leaving out ElevenLabs and LiveKit). Cards only describe the offer: James wants no links, codes or eligibility rules on them (2026-12-30), since founders get those once they're in. **Never put partner codes or private links in this repo: it's public.**
- **The /info paragraph:** edit the text inside `<p id="copy">` in `info.html`. Keep `<span data-max=".38">I think</span>` (a dim bulb) and `<span data-hot>I know.</span>` (the brightest one). The script wraps every word in a span itself, so don't add any.
- **The application questions:** change them in Tally, not here. The form's dark colours and mono font come from the form's theme in Tally (free plan, so there's no custom CSS).

## Rules that keep things working

- **Dark is the default for everyone** and light is opt-in, because the home page is a bulb lighting a dark room. `colors.js` remembers the choice in the browser.
- **A new page needs** `<script src="colors.js"></script>` right after `watch.js` (no `defer`, or the page flashes dark first) and `<span class="mode"></span>` on the right of its title bar.
- **Three things don't follow the colour list:** the Tally form (its dark theme is set in Tally; light mode flips it with a filter, `--form-filter`, so a photo in the form would look like a negative), the tab icon, and `bulb.svg` in the title bar.
- **Code that draws with colours** (the `/info` words and their light) reads them with `SICColors.rgb("--name")` and repaints in `SICColors.onChange`.
- **Don't change the home page's layout without asking James.** `fitBulb()` in `index.html` sizes the bulb and banner to whatever room is left. Anything added near the bulb or Apply shrinks it, and on short phones the banner overflows. The home output area (`#log`) is capped at 26vh for the same reason, which is why `/help` and the longer commands only work from the info page on.
- **Keep the footer identical on every page.** The hint row under the prompt is identical on info, apply and resources. Home's shows only `[/info]` on purpose.
- **Keep `?scout=` referrals working.** Scouts share links like `/apply?scout=name`. `term.js` adds the page's query string to the `.btn` links between pages and to typed commands like `/apply`, `index.html` adds it to the Apply button, and `apply.html` passes it into the form's hidden `scout` and `lead` fields. Test any link or navigation change with a query string attached.
- **Put output on screen with `textContent` only**, never `innerHTML`: people type into the prompt.
- **Let `term.js` draw ASCII boxes and rules.** Put `data-frame` (or `data-frame="shadow"`) on a box and `data-rule` on a dashed line. `term.js` sizes them in whole characters and redraws them on resize and after the font loads. Don't hand-type their width.
- **Keep the font JetBrains Mono, with ligatures off** (`font-variant-ligatures: none` in `term.css` and on the home page's art). The ASCII art depends on every character being the same width.
- **Keep `prefers-reduced-motion` working:** each page has a no-animation path.
- **`[ Log in ]` does nothing on purpose** until the founder dashboard is deployed (see the comment in the footer).
- **The two money figures differ on purpose:** the home tagline says "$35k" and the /info text says "$30K". James chose both. Don't "fix" either one.
- **No secrets in the repo.** `.env*` and `.vercel` are git-ignored, and the repo is public.

## Testing a change

`node --test tests/*.test.mjs` (Node 24, no install) covers the confirmation script, loaded with stand-ins for Google's services, and the colour rules. For the pages, serve the folder (`python -m http.server 5500`, then open http://127.0.0.1:5500) and check:

- These window sizes: 390×760 (phone), 375×667 (small phone), 1366×657 (short laptop) and 1280×800.
- Home loads, the bulb lights, the banner types out, and nothing overlaps or runs off the screen. Typing `/info` opens the info page; anything else answers "type /info to start.".
- On the info page, `/help` lists every command and each one answers.
- `/apply?scout=test`: the form loads, and links between pages keep `?scout=test`.
- `[light]` and `[dark]` in the title bar switch every page, and the choice sticks from page to page.
- The footer and hint row look the same on every page they should.
