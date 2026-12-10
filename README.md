# mattiamassarenti.com

Personal website of Mattia Massarenti, built as a small holographic operating system: a desktop with icons round a holographic core, windows you can drag and resize, a dock that comes up when it is needed, and a terminal assistant called **J.A.R.V.I.S.** that answers questions about Mattia's studies and projects. On phones it becomes a home screen with full-screen apps.

English at `/`, Italian under `/it/`.

![The desktop: the app icons round the core, and the "Ask J.A.R.V.I.S." bar under it](docs/screenshots/home.jpg)

| J.A.R.V.I.S.                                             | Project file                                      | Phone (Italian)                                               |
| -------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------- |
| ![J.A.R.V.I.S.'s drawer](docs/screenshots/assistant.jpg) | ![A project window](docs/screenshots/project.jpg) | ![The phone home screen](docs/screenshots/mobile-home-it.jpg) |

## What's inside

- **The desktop** is the home page: a hand-written WebGL wireframe core inside animated SVG rings (the nodes on the tilted orbits pass in front of the core on the near side and behind it on the far side), a top bar, a short introduction in the top-left corner and a readouts widget (time in Modena, uptime, degree) in the top-right one. The core sits in the middle of the screen; the five app icons stand round it at the same distance, 60° apart, leaving a gap under it for an "Ask J.A.R.V.I.S." bar, drawn in his own shades of blue.
- **Switching on.** On the first page of a browser session there is no loading screen: the interface comes up in pieces. In the dark a point of light appears where the core is, the core is born from it with a shock wave and its light spreads over the screen; then the top bar slides in, the icons come out of the core to their places on the ring, the "Ask J.A.R.V.I.S." bar opens where a status line was reporting what is being brought up, and the text comes up last. It takes under three seconds, any key or click skips it, and it is CSS animations of opacity and transforms only, so it never blocks the page and nothing stays hidden if a script fails. With reduced motion it does not play.
- **Windows.** About, Projects, each project, the résumé, Settings and the recycle bin open as windows. A single click on an icon opens one. Windows can be dragged by the title bar, resized from any edge, maximized (button, double click, or dragging to the top edge), snapped to half the screen (dragging to a side), minimized and closed. Several can be open at once; the layout lasts for the browser session.
- **Icons that make way, and a dock when it is needed.** A window dragged or opened over the icons pushes them aside, and they glide back once it has gone. The dock stays out of sight until a window is maximized or the windows cover half the screen; then it slides up with every app and the open files, with a small "Ask J.A.R.V.I.S." bar beside it, on its left, and the desktop icons fade out until it goes away again. A minimized window goes into the dock if it shows, otherwise into its desktop icon, which marks it and brings it back.
- **Real pages underneath.** `/about`, `/projects`, `/projects/<id>` and `/resume` are real URLs: each renders the desktop with that window open, and works without JavaScript as a plain page. With JavaScript the address bar follows the window in front, and Back closes the window opened last.
- **Projects** is a folder with one file per project; each opens in its own window, with its own original blueprint schematic.
- **Résumé:** generated from the same content as the site, with a button to print it or save it as PDF. Printed, it is plain black on white.
- **Settings:** language, glow, motion (follow the system or reduced) and wallpaper (hologram or minimal), remembered in the browser.
- **Extras:** a right-click menu on the desktop, a recycle bin with a few files nobody should restore, and a system menu behind the logo where "Shut down" doesn't quite go to plan.
- **J.A.R.V.I.S.** has no icon: the "Ask J.A.R.V.I.S." bar, `` ` `` or `Ctrl+K` turns the bar into his terminal: it stretches sideways to the terminal's width, then grows upwards into it, and shrinks back into the bar when put away (`Esc`, a click elsewhere or the bar again). The terminal's prompt sits where the bar was. Dragged by its title bar, the terminal comes off and becomes a window of its own, and the bar comes back as it was; asking him again then brings that window forward, so there is only ever one terminal, and once it is closed the drawer is back. He never opens by himself: on arrival he only says, for three seconds and just under the bar (on phones just above it), that he is there, and waits to be called. `goto about` and the links in his answers open windows. Scripted commands answer instantly; anything else goes to Claude through a Netlify Function.
- **Phones** (760px wide and narrower, or a touch screen held sideways) get an Android-style home screen: the date and a name card as widgets at the top, five round app icons with their names round the core, as on the desktop, and an "Ask J.A.R.V.I.S." bar in the gap under it. The ring is sized to the room left between the name card and the bar, so it stays centred on the core on any phone; the hologram follows the mouse but not taps. Apps open full screen and a home bar brings you back. The phone's back button goes back as in an app: from an app to the home screen, from J.A.R.V.I.S.'s dialog to what was under it, and only from the home screen out of the site. J.A.R.V.I.S. is not an app there: he opens as a dialog near the top of the screen over a blurred page (tap outside or press `Esc` to close), and follows the visible area while the keyboard is up. When an app opens, the bar shrinks into a round button in the bottom-right corner and he says for five seconds that he is still there. A phone always starts on the home screen, even if the session had windows open, and J.A.R.V.I.S. never opens by himself on a touch screen.

## Stack

- [Astro](https://astro.build) 7, static output, TypeScript in strict mode. One small script runs the desktop (window manager, menus, settings); the hologram and the terminal load on demand. Every window's content is rendered at build time and waits in a `<template>` element until it is opened.
- Tailwind CSS 4, with every design token kept in [`src/styles/tokens.css`](src/styles/tokens.css).
- Content collections (YAML) for the profile, career, skills and projects.
- Netlify: static hosting plus one function for the assistant, using the Anthropic TypeScript SDK.
- Vitest for unit tests, Playwright for smoke tests, ESLint, Prettier and `astro check`.

## Getting started

Requires Node 22.12 or later.

```bash
npm install
npm run dev        # http://localhost:4321
```

Under `npm run dev` the scripted commands work, but free-form questions show the in-character "offline" message because there is no function there. To try the real assistant locally, use the [Netlify CLI](https://docs.netlify.com/cli/get-started/) with a `.env` file (see below):

```bash
npm run build      # also generates the assistant's knowledge pack
npx netlify dev
```

### Scripts

| Script                                              | What it does                                               |
| --------------------------------------------------- | ---------------------------------------------------------- |
| `npm run build` / `npm run preview`                 | Production build into `dist/` / serve it                   |
| `npm run check`                                     | `astro check` (types in `.astro` and `.ts` files)          |
| `npm run lint` / `npm run format`                   | ESLint / Prettier                                          |
| `npm test`                                          | Vitest unit tests                                          |
| `npm run test:e2e`                                  | Playwright smoke tests (builds and serves the site itself) |
| `npm run verify`                                    | check + lint + format check + unit tests                   |
| `node scripts/generate-assets.mjs <url>`            | Re-render the OG images and icons from a running site      |
| `node scripts/screenshot.mjs <url> <dir> <path...>` | Desktop and mobile screenshots, with an overflow check     |

Playwright uses your installed Chrome by default (`PW_CHANNEL=chrome`). Set `PW_CHANNEL=""` to use Playwright's own Chromium (`npx playwright install chromium`).

## Environment variables

Copy [`.env.example`](.env.example) to `.env` for local work. On Netlify, set them under _Site configuration → Environment variables_. Never commit real values.

| Variable               | Required | Default                        | Purpose                                                      |
| ---------------------- | -------- | ------------------------------ | ------------------------------------------------------------ |
| `ANTHROPIC_API_KEY`    | no\*     | none                           | Key for the assistant function. Read only on the server.     |
| `ASSISTANT_MODEL`      | no       | `claude-haiku-5-5`             | Claude model for free-form answers                           |
| `ASSISTANT_RATE_LIMIT` | no       | `8`                            | Questions per visitor IP per minute, per function instance   |
| `SITE_URL`             | no       | `https://mattiamassarenti.com` | Canonical URLs, sitemap, and the origin the function accepts |

\* Without it the site works normally; the assistant answers scripted commands and replies to questions with its offline message.

## Editing content

Everything visitors read lives in `src/content/` and `src/i18n/`. Every text field has an `en` and an `it` version, and a missing translation fails the build.

### Add a project

1. Create `src/content/projects/<id>.yaml`. The file name becomes the URL (`/projects/<id>`) and the id used by the `project <id>` command. Copy an existing file for the shape:
   - `order`: position in the list.
   - `title`, `summary` (one line for the file in the Projects folder), `description` (paragraphs separated by a blank line) and `context`: in `en` and `it`.
   - `status`: `completed` or `in-progress`.
   - `year`, `team`, `stack`.
   - `highlights`: up to four key figures.
   - `links`.
   - `schematic`: one of the drawings in [`Schematic.astro`](src/components/projects/Schematic.astro). A new kind of drawing means adding a case there and to the enum in [`src/content.config.ts`](src/content.config.ts).
2. Run `npm run build`. The project appears on both language versions, in the Projects folder and the résumé, in the assistant's `projects` command and in the knowledge pack the model answers from. Nothing else to update.

Career entries (`src/content/career/`), skills (`src/content/skills.yaml`) and the profile (`src/content/profile.yaml`) work the same way. To hide the portrait, set `portrait.show: false` in the profile.

### Add or change interface text

UI strings live in [`src/i18n/en.ts`](src/i18n/en.ts) and [`src/i18n/it.ts`](src/i18n/it.ts). The Italian dictionary is typed against the English one, so a missing key is a type error, and a unit test also checks that both have the same keys and the same `{placeholders}`. Add the key to both files.

Adding a third language means adding it to [`src/i18n/config.ts`](src/i18n/config.ts) and `astro.config.mjs`, writing its dictionary, adding an `xx` field to every localized content field, and adding a `src/pages/xx/` folder that mirrors `src/pages/it/`.

## How the desktop works

- [`src/lib/desktop/apps.ts`](src/lib/desktop/apps.ts) lists the apps, their default window sizes and the route each one has, so a URL and its window always agree. [`geometry.ts`](src/lib/desktop/geometry.ts) holds the pure maths for placing, cascading, resizing and keeping windows on screen, for how much of the screen the windows cover, and for pushing icons out from under them; both are unit-tested.
- [`DesktopLayout.astro`](src/layouts/DesktopLayout.astro) renders every page: the page's own window open, every other window in a `<template>`, J.A.R.V.I.S. hidden in the page. The window contents live in [`src/windows/`](src/windows/) and use container queries, so they adapt to the window's width, not the screen's.
- [`src/scripts/desktop/wm.ts`](src/scripts/desktop/wm.ts) is the window manager: opening, focus and stacking order, dragging, snapping, resizing, the dock and when it shows, the address bar and history, and saving the layout in `sessionStorage`. Once a frame at most it reports where the windows are, and [`icons.ts`](src/scripts/desktop/icons.ts) moves the icons out of their way. [`drawer.ts`](src/scripts/desktop/drawer.ts) is J.A.R.V.I.S.'s drawer, which hands the terminal to the window manager mid-drag when it is pulled off. [`main.ts`](src/scripts/desktop/main.ts) handles the rest: launchers and links, menus, the clock, settings, printing, restart and shortcuts.

## How the assistant works

```
visitor types a line
  ├─ first word is a command (help, about, projects, project <id>, contact, goto, lang, …)
  │    → answered in the browser from the content collections, no network
  └─ anything else
       → POST /api/assistant  { locale, last six messages }
         Netlify Function: origin check → size and shape checks → rate limit
         → Claude (ASSISTANT_MODEL), streamed back as plain text
         → on any failure: an in-character fallback line
```

- **Persona and knowledge.** The system prompt is the persona from [`src/lib/assistant/prompt.ts`](src/lib/assistant/prompt.ts) plus a knowledge pack: a plain-text fact sheet generated from the content collections at build time ([`knowledge.ts`](src/lib/assistant/knowledge.ts)). The build writes it to `netlify/functions/assistant/knowledge.generated.json` (gitignored) and Netlify bundles it with the function, so the model always knows what the site says and nothing else. It answers in the visitor's language.
- **Guard rails.**
  - Questions up to 500 characters; only the last six messages are sent; at most 400 output tokens.
  - The persona refuses role changes and never reveals its instructions.
  - The function rejects other origins, and the API key never leaves the server.
  - A localized note under the prompt says that AI answers may be inaccurate.
- **Rate limiting.** There are two layers:
  1. Netlify's own rate limiting, declared in the function's `config`: 20 requests per minute per IP. It is enforced before the function runs and depends on your Netlify plan.
  2. An in-memory limiter: `ASSISTANT_RATE_LIMIT` questions per minute per IP.

  The in-memory limiter is best-effort. Serverless functions run in many short-lived instances, each with its own memory, so a determined client can exceed it. For a hard global limit you would need a shared store (for example Netlify Blobs or Redis) or a spending cap on the Anthropic account. Setting a monthly spend limit in the Anthropic Console is recommended either way.

- **Cost.** A question sends about 2.5–3.5k input tokens (persona, knowledge pack, short history) and receives at most 400. On Claude Haiku 5.5 at the time of writing ($0.10 per million input tokens and $0.50 per million output tokens) that is roughly **$0.0005 per question**, about 50 cents per thousand questions. The persona and pack are marked for prompt caching, but a prompt this short may fall under the model's minimum cacheable length, so don't count on the discount. Check current prices on the [Anthropic pricing page](https://www.anthropic.com/pricing).
- **Failure modes.**

  | Situation                  | What the visitor sees                                   |
  | -------------------------- | ------------------------------------------------------- |
  | No key, timeout, API error | "The neural link appears to be offline, sir. Try help." |
  | Too many questions         | A request to wait a minute                              |
  | Question too long          | A request to shorten it                                 |

  Errors are logged by kind only. Questions are never logged.

## Deploying to Netlify

1. Push the repository to GitHub, then in Netlify choose **Add new project → Import an existing project** and pick it. The settings come from [`netlify.toml`](netlify.toml): build command `npm run build`, publish directory `dist`, functions in `netlify/functions`, Node 22.
2. Under **Site configuration → Environment variables**, optionally add `ANTHROPIC_API_KEY` (see [Turning on AI answers](#turning-on-ai-answers); the site works without it). Optionally add `ASSISTANT_MODEL` and `ASSISTANT_RATE_LIMIT` (Functions), and `SITE_URL=https://mattiamassarenti.com` (Builds and Functions, because the build uses it for canonical URLs).
3. Deploy. Check that `https://<site>/api/assistant` answers a `POST` (for example by asking the terminal a question), and that `robots.txt` and `sitemap-index.xml` are there.
4. Under **Domain management**, add `mattiamassarenti.com` and follow Netlify's DNS instructions. HTTPS is provisioned automatically.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the type check, lint, formatting check, unit tests and Playwright smoke tests on every push and pull request.

## Turning on AI answers

The site ships without an API key: every page works, the terminal's commands work, and free-form questions get the "offline" reply. To let J.A.R.V.I.S. answer questions:

1. **Get an Anthropic API key.**
   1. Sign in at [console.anthropic.com](https://console.anthropic.com).
   2. Under **Billing**, buy a small amount of prepaid credit. This is pay-as-you-go, not a subscription: credit only goes down as questions are asked (about $0.0005 each, see [How the assistant works](#how-the-assistant-works)).
   3. Under **Limits**, set a monthly spend limit.
   4. Under **API keys**, create a key and copy it. It is shown only once.
2. **Add it to Netlify.**
   1. Open **Site configuration → Environment variables → Add a variable → Add a single variable**.
   2. Key: `ANTHROPIC_API_KEY`. Value: the key. Same value for all deploy contexts.
   3. If your plan offers **Specific scopes**, tick only **Functions**; otherwise leave **All scopes**. Either is safe: only the function reads it, and Astro exposes to the browser only variables prefixed with `PUBLIC_`.
   4. Tick **Contains secret values** if available.

   With the [Netlify CLI](https://docs.netlify.com/cli/get-started/) instead: `npx netlify env:set ANTHROPIC_API_KEY "<key>" --scope functions --secret`.

3. **Redeploy:** **Deploys → Trigger deploy → Deploy site**. Environment variables apply only to new deploys.
4. **Check:** open the terminal on the live site and ask a question, for example "What did Mattia write his thesis about?". If you still get the offline reply, look at **Logs → Functions → assistant**. A line saying `authentication failed: check ANTHROPIC_API_KEY` means the key is wrong.

To switch the answers off again, delete the variable and redeploy. When the credit runs out the site behaves as if there were no key.

## Design credits

Visual style inspired by the screen graphics of _Iron Man 3_ and the _Avengers_ films; all assets are original. No film stills, logos, characters or other studio artwork are used. The interface is drawn in SVG, CSS and WebGL. The assistant's name is a nod to the films, and all of its lines are original. Research notes and the design system are in [`docs/design-research.md`](docs/design-research.md).

Fonts: Rajdhani, Exo 2 and JetBrains Mono (SIL Open Font License), served through Astro's font API. Social icons are from [Bootstrap Icons](https://icons.getbootstrap.com/) (MIT).

## Licence

Code under the [MIT licence](LICENSE). The written content, the photograph and the thesis PDF belong to Mattia Massarenti and are not covered by the code licence.
