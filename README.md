# mattiamassarenti.com

Personal website of Mattia Massarenti, built as a holographic workshop interface: glowing wireframes, segmented rings, glass panels and a terminal assistant called **J.A.R.V.I.S.** that answers questions about Mattia's studies and projects.

English at `/`, Italian under `/it/`.

![Home: the workbench with the neural core](docs/screenshots/home.jpg)

| Assistant                                                    | Project file                                               | Mobile (Italian)                                                   |
| ------------------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| ![The J.A.R.V.I.S. terminal](docs/screenshots/assistant.jpg) | ![An exploded project panel](docs/screenshots/project.jpg) | ![The About page on a phone](docs/screenshots/mobile-about-it.jpg) |

## What's inside

- **Home:** a boot sequence on the first visit of a session, then the workbench: a hand-written WebGL wireframe core inside animated SVG rings, live readouts (time in Modena, uptime, degree) and the assistant itself, docked in the right column.
- **About:** a holographic portrait, career timeline, skills with a network diagram, and contacts.
- **Projects:** cards that morph into an "exploded" detail page. Each project has its own original blueprint schematic.
- **The assistant:** a glass terminal on every page. On the home page it is always open, docked in the layout. Leave the home page and it morphs into the button in the bottom-right corner (a view transition) and says for five seconds that it is still there. Coming back, the button sinks and fades, then the docked terminal opens as on a fresh load. Elsewhere it opens with `` ` `` or `Ctrl+K` and closes with `Esc`. On phones it opens as a dialog near the top of the screen over a blurred page, and follows the visible area while the keyboard is up. A navigation started from the terminal itself (`goto`, a link in its output) keeps it open. It keeps its state while you move between pages. Scripted commands answer instantly; anything else goes to Claude through a Netlify Function.

## Stack

- [Astro](https://astro.build) 7, static output, TypeScript in strict mode. Islands only where needed: the hologram, the terminal and the live readouts.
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
   - `title`, `summary` (one line for the card), `description` (paragraphs separated by a blank line) and `context`: in `en` and `it`.
   - `status`: `completed` or `in-progress`.
   - `year`, `team`, `stack`.
   - `highlights`: up to four key figures.
   - `links`.
   - `schematic`: one of the drawings in [`Schematic.astro`](src/components/projects/Schematic.astro). A new kind of drawing means adding a case there and to the enum in [`src/content.config.ts`](src/content.config.ts).
2. Run `npm run build`. The project appears on both language versions, in the assistant's `projects` command and in the knowledge pack the model answers from. Nothing else to update.

Career entries (`src/content/career/`), skills (`src/content/skills.yaml`) and the profile (`src/content/profile.yaml`) work the same way. To hide the portrait, set `portrait.show: false` in the profile.

### Add or change interface text

UI strings live in [`src/i18n/en.ts`](src/i18n/en.ts) and [`src/i18n/it.ts`](src/i18n/it.ts). The Italian dictionary is typed against the English one, so a missing key is a type error, and a unit test also checks that both have the same keys and the same `{placeholders}`. Add the key to both files.

Adding a third language means adding it to [`src/i18n/config.ts`](src/i18n/config.ts) and `astro.config.mjs`, writing its dictionary, adding an `xx` field to every localized content field, and adding a `src/pages/xx/` folder that mirrors `src/pages/it/`.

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
