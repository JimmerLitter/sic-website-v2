# SIC website: notes for AI coding agents

The Startup Incubator Club (UCSD) site: a terminal-style landing page, a program info page and an application form. Read this before changing anything.

## Stack and deploy

- Plain static HTML, CSS and vanilla JS. No build step, no framework, no `package.json`, no dependencies. Don't add any.
- One Vercel function, `api/tally-confirm.js`, using Node's built-ins only (see "Applicant confirmation email" below).
- Hosted on Vercel. **Every push to `main` deploys to production** (https://sic-website-v2.vercel.app). Work on a branch and open a pull request: Vercel posts a preview link, and James merges once it looks right.
- `vercel.json` only turns on `cleanUrls`, so `/info` serves `info.html`.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Home. A small 3D renderer draws a light bulb in ASCII characters, then types the `/goal` banner and shows the Apply button and tagline. Its prompt accepts only `/info`. |
| `info.html` | Program info. The paragraph in `#copy` "streams" in word by word, and each word glows like a nixie tube. A blurred `<canvas id="light">` paints the glow behind it. |
| `apply.html` | The application: an embedded Tally form (`Dq157E`) inside an ASCII frame. The form's title ("/goal") comes from Tally. |
| `term.js` | Shared by all three pages: the command prompt (`SICTerm`), the `/help` list, the command text, and the ASCII boxes and rules. |
| `term.css` | Shared look: colours, title bar, prompt, output lines, footer. |
| `api/tally-confirm.js` | Emails each applicant a confirmation when Tally reports a completed application. |
| `tests/` | `node --test tests/*.test.mjs`. `.vercelignore` keeps it off the live site. |

## Applicant confirmation email

The form's webhook in Tally (Integrations, Webhooks) posts every completed application to `https://startupincubatorsd.com/api/tally-confirm`, signed with a signing secret. The function checks the `Tally-Signature` header, takes the address from the question labelled "UCSD email" (the form also asks for reference emails, which must never get it; if that label changes, it falls back to the first email question), and sends one short plain-text email through Resend from `james@startupincubatorsd.com` (the thank-you page promises it comes from there), with a blind copy to james@ so he has a record. Replies land in his Gmail. A Resend idempotency key stops Tally's retries from sending it twice.

- Env vars, in Vercel Production only, set by James: `RESEND_API_KEY` and `TALLY_SIGNING_SECRET`. Without them it answers 500 and sends nothing.
- The wording, sender and reply-to are constants at the top of the file.
- Resend sends from the domain only after its DNS records are added at Namecheap. They sit on a `send.` subdomain plus a `resend._domainkey` record. Never touch the Google MX, SPF, DKIM or DMARC records.
- Tally's own email to the form owner on each submission is separate and stays on.

## Common changes

- **Text for `/mission`, `/connections`, `/history`, `/talent`:** edit `TEXT` near the top of `term.js`. Each string is its own output line. A list of `[label, text]` pairs (like the `/connections` list) prints as two columns, and text that wraps stays in its column.
- **How replies look:** on the info page every reply streams in and glows like the /info paragraph (`onOutput` in `info.html` turns each reply's words into bulbs). Home and apply show plain dim text.
- **The job board link:** set `TALENT_URL` in `term.js`. `/talent` prints its text, then links to it. While it's empty, the last line reads "job board: coming soon.".
- **A new command:** add it to `commands` in `SICTerm` (or to `TEXT` if it only prints), and add a line to `HELP`. Lines in `HELP` are padded so the descriptions line up.
- **The /info paragraph:** edit the text inside `<p id="copy">` in `info.html`. Keep `<span data-max=".38">I think</span>` (a dim bulb) and `<span data-hot>I know.</span>` (the brightest one). The script wraps every word in a span itself, so don't add any.
- **The application questions:** change them in Tally, not here. The form's dark colours and mono font come from the form's theme in Tally (free plan, so there's no custom CSS).

## Rules that keep things working

- **Don't change the home page's layout without asking James.** `fitBulb()` in `index.html` sizes the bulb and banner to whatever room is left. Anything added near the bulb or Apply shrinks it, and on short phones the banner overflows. The home output area (`#log`) is capped at 26vh for the same reason, which is why `/help` and the longer commands only work from the info page on.
- **Keep the footer identical on all three pages.** The hint row under the prompt is identical on info and apply. Home's shows only `[/info]` on purpose.
- **Keep `?scout=` referrals working.** Scouts share links like `/apply?scout=name`. `term.js` adds the page's query string to the `.btn` links between pages and to typed commands like `/apply`, `index.html` adds it to the Apply button, and `apply.html` passes it into the form's hidden `scout` and `lead` fields. Test any link or navigation change with a query string attached.
- **Put output on screen with `textContent` only**, never `innerHTML`: people type into the prompt.
- **Let `term.js` draw ASCII boxes and rules.** Put `data-frame` (or `data-frame="shadow"`) on a box and `data-rule` on a dashed line. `term.js` sizes them in whole characters and redraws them on resize and after the font loads. Don't hand-type their width.
- **Keep the font JetBrains Mono, with ligatures off** (`font-variant-ligatures: none` in `term.css` and on the home page's art). The ASCII art depends on every character being the same width.
- **Keep `prefers-reduced-motion` working:** each page has a no-animation path.
- **`[ Log in ]` does nothing on purpose** until the founder dashboard is deployed (see the comment in the footer).
- **The two money figures differ on purpose:** the home tagline says "$35k" and the /info text says "$30K". James chose both. Don't "fix" either one.
- **No secrets in the repo.** `.env*` and `.vercel` are git-ignored, and the repo is public.

## Testing a change

Only the confirmation email has tests: `node --test tests/*.test.mjs` (Node 24, no install). For the pages, serve the folder (`python -m http.server 5500`, then open http://127.0.0.1:5500) and check:

- These window sizes: 390×760 (phone), 375×667 (small phone), 1366×657 (short laptop) and 1280×800.
- Home loads, the bulb lights, the banner types out, and nothing overlaps or runs off the screen. Typing `/info` opens the info page; anything else answers "type /info to start.".
- On the info page, `/help` lists every command and each one answers.
- `/apply?scout=test`: the form loads, and links between pages keep `?scout=test`.
- The footer and hint row look the same on every page they should.
