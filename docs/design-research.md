# Design research: Stark-style holographic interfaces

This document collects the references studied before building the site, analyses the visual language of Tony Stark's screen graphics in _Iron Man 3_ (2013), _The Avengers_ (2012) and _Avengers: Age of Ultron_ (2015), and maps each element to a web implementation.

All references are links only. No image from these films is stored in this repository, and every asset on the site is original.

## A note on method and confidence

The sources fall into three groups:

- **Read in full:** pages whose text was read and quoted below (marked **[read]**).
- **Partially read:** pages where only part of the text was available (marked **[partial]**).
- **Indexed only:** pages that block automated reading. Their subject comes from search-result excerpts (marked **[indexed]**).

None of the sources states hex colours, typefaces, stroke widths in pixels or animation timings. The production artists describe process and intent ("sleek-blue/cyan transparent graphics", "they glow in a glassy way", "layering of transparencies"). The palette, font choices and timing values in this document are therefore **derived**: they combine those descriptions with the look of the films, and are tuned for a web page that must also meet WCAG AA contrast. Treat them as design decisions, not as measured film values.

## 1. References

### Studios and artists

| #   | Reference                                                                                                                                                                                                                                               | What it shows                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | [Territory Studio: Marvel's Avengers: Age of Ultron](https://territorystudio.com/project/marvels-avengers-age-of-ultron) **[read]**                                                                                                                     | Studio case study: over 200 screens across 11 sets, Stark's lab "dozens of screens" covering engineering, robotics, AI, avionics and architecture; Stark's style "evolved" to a "darker, yet very human" mood. |
| 2   | [Cantina Creative: Avengers: Age of Ultron](https://cantinacreative.com/film/avengers-age-ultron) **[indexed]**                                                                                                                                         | Studio page and showreel for the Mark 43–45 HUDs.                                                                                                                                                              |
| 3   | [Pushing Pixels: conversation with Jayse Hansen](https://www.pushing-pixels.org/?p=7447) **[read]**                                                                                                                                                     | Hansen on the Avengers Mark VII HUD: HUD placed at the actor's cheeks, "small micro text" tied to the story, a pattern-reading Circos-style diagnostic, glass screens with "lots of black" negative space.     |
| 4   | [Pushing Pixels: interview with Alan Torres](https://www.pushing-pixels.org/2015/11/19/the-art-and-craft-of-screen-graphics-interview-with-alan-torres.html) **[read]**                                                                                 | Stark's UI is "flashy, sleek and rock n' roll"; "it's all about the layering of transparencies"; Mark 44/45 HUD stills.                                                                                        |
| 5   | [Pushing Pixels: interview with Venti Hristova](https://www.pushing-pixels.org/?p=12302) **[read]**                                                                                                                                                     | The Marvel look as "sleek-blue/cyan transparent graphics"; a UI language and colour scheme set first and shared across hero and background screens.                                                            |
| 6   | [Pushing Pixels: interview with John Koltai](https://www.pushing-pixels.org/2014/02/12/the-craft-of-screen-graphics-and-movie-user-interfaces-interview-with-john-koltai.html) **[indexed]**                                                            | Screen-graphics designer on the craft of film UI in the Marvel era.                                                                                                                                            |
| 7   | [Jayse Hansen: Creating the Iron Man HUD for The Avengers (Vimeo)](https://vimeo.com/44134435) **[indexed]**                                                                                                                                            | Breakdown video of the Mark VII HUD build.                                                                                                                                                                     |
| 8   | [The Next Web: Jayse Hansen on creating tools the Avengers use](https://thenextweb.com/news/jayse-hansen-on-creating-tools-the-avengers-use-to-fight-evil-touch-interfaces-and-project-glass) **[indexed]**                                             | Hansen on breaking usability rules "to make it dynamic enough"; the HUD Bible of every earlier suit HUD.                                                                                                       |
| 9   | [The Creators Project: meet the man behind the technology in The Avengers](https://thecreatorsproject.vice.com/blog/meet-the-man-behind-the-fantastical-technology-in-ithe-avengersi-irise-of-the-planet-of-the-apesi-i2012i-and-more-qa) **[indexed]** | Q&A with Hansen on The Avengers screens.                                                                                                                                                                       |

### Production write-ups

| #   | Reference                                                                                                                                                                                       | What it shows                                                                                                                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10  | [ProVideo Coalition: Upping the HUD ante with After Effects](https://www.provideocoalition.com/upping-the-hud-ante-with-adobe-after-effects/) **[read]**                                        | Iron Man 3: 2D elements turned into "a physical presence like a hologram"; widgets "glow in a glassy way"; light streaks; two laser lights projecting holograms.                                                    |
| 11  | [ProVideo Coalition: The Avengers, taking the HUD to new heights](https://www.provideocoalition.com/marvels_the_avengers_taking_the_hud_to_new_heights/amp/) **[read]**                         | Mark VII Diagnostic, Battle and Flight modes; a 2D radar map that unfolds into a 3D environment; the whole HUD spinning 180° into battle mode; "tiny micro-text".                                                   |
| 12  | [CGW: Cantina Creative gives Iron Man 3 a "Heads Up"](https://www.cgw.com/Press-Center/Web-Exclusives/2013/Cantina-Creative-Gives-Iron-Man-3-a-Heads-Up-.aspx) **[read]**                       | Volumetric light beams from optical flares; reflections of the environment on widgets; Sketch and Toon rendering to "vary line weights in space"; the Mark 42 boot-up with a holographic helmet and miniature suit. |
| 13  | [ProVideo Coalition: Cantina Creative on designing HUDs for movies and real life](https://www.provideocoalition.com/cantina-creative-on-designing-huds-for-movies-and-real-life/) **[indexed]** | Cantina's design principles; "every single HUD needs to tell a story".                                                                                                                                              |
| 14  | [School of Motion: Stephen Lawes of Cantina Creative](https://schoolofmotion.com/blog/designing-the-ui-of-tomorrow-stephen-lawes-of-cantina-creative) **[indexed]**                             | Cantina's creative director on designing film UI.                                                                                                                                                                   |
| 15  | [Creative Bloq: The Cinema 4D secrets of Iron Man's interface](https://www.creativebloq.com/3d/cinema-4d-secrets-iron-mans-interface-61515419) **[partial]**                                    | Territory on bringing Iron Man's holographic display to life in Age of Ultron.                                                                                                                                      |
| 16  | [Maxon: Behind the screens of feature films](https://www.maxon.net/en/article/behind-the-screens-of-feature-films) **[indexed]**                                                                | Cinema 4D in Cantina's and Territory's Marvel screen work.                                                                                                                                                          |
| 17  | [Maxon: Cinema 4D on Avengers: Age of Ultron](https://www.maxon.net/en/article/maxon-cinema-4d-inspires-vfx-and-animation-artistry-on-avengers-age-of-ultron) **[indexed]**                     | Mark 42–45 HUD assets generated and rendered in Cinema 4D.                                                                                                                                                          |
| 18  | [AWN: Keeping it user friendly, graphic UIs for Age of Ultron](https://www.awn.com/vfxworld/keeping-it-user-friendly-graphic-uis-avengers-age-ultron) **[indexed]**                             | Making on-set screens read as holograms with correct depth.                                                                                                                                                         |
| 19  | [AWN: Animal Logic gets graphic on Age of Ultron](https://www.awn.com/vfxworld/animal-logic-gets-graphic-avengers-age-ultron) **[indexed]**                                                     | About 80 graphics shots, including the hologram of the AI and a 3D cyberspace view.                                                                                                                                 |
| 20  | [CGW: Creating visual realism for Age of Ultron](https://www.cgw.com/Press-Center/Web-Exclusives/2015/Creating-Visual-Realism-for-Age-of-Ultron.aspx) **[indexed]**                             | Cantina pushing the "photographic quality" of the HUDs further.                                                                                                                                                     |
| 21  | [CGW: Stark Realities](https://cgw.com/Publications/CGW/2013/Volume-36-Issue-4-May-June-2013-/Stark-Realities.aspx) **[indexed]**                                                               | Iron Man 3 feature: 17 vendors, Mark 42 self-assembly.                                                                                                                                                              |
| 22  | [fxguide: Iron Man 3, more suits to play with](https://www.fxguide.com/?p=42731) **[indexed]**                                                                                                  | Vendor breakdown; suit designs shared between houses.                                                                                                                                                               |
| 23  | [Vice: an exclusive look inside Iron Man's suit (Age of Ultron)](https://www.vice.com/en/article/take-an-exclusive-look-inside-iron-mans-suit-from-marvels-avengers-age-of-ultron) **[read]**   | Territory's lab diagnostics: suit parts "exploded out" to check for metal fatigue; screens "showing constant activity"; Iron Legion check-ups.                                                                      |
| 24  | [Gizmodo: meet the team who designed the technology in Age of Ultron](https://gizmodo.com/meet-the-crack-team-who-designed-the-technology-in-age-1702594899) **[indexed]**                      | Interfaces kept dark and dense to match the film's mood.                                                                                                                                                            |
| 25  | [Gizmodo: a close look at the interfaces from the Avengers](https://gizmodo.com/a-close-look-at-the-crazy-interfaces-from-the-avengers-1705430190) **[indexed]**                                | Gallery of Age of Ultron screens.                                                                                                                                                                                   |
| 26  | [Gizmodo: the visual effects behind Iron Man's HUD in Iron Man 3](https://gizmodo.com/the-visual-effects-behind-iron-mans-hud-in-iron-man-3-510227528) **[indexed]**                            | Iron Man 3 HUD breakdown reel.                                                                                                                                                                                      |
| 27  | [Gizmodo: the making of Tony Stark's interfaces (Iron Man 2)](https://gizmodo.com/the-making-of-tony-starks-incredible-interfaces-5578966) **[read]**                                           | Prologue's earlier work that set up the holographic table.                                                                                                                                                          |

### Analysis and fan breakdowns

| #   | Reference                                                                                                                                                                                     | What it shows                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 28  | [HUDs+GUIs: Design of The Avengers](https://www.hudsandguis.com/2013/05/15/the-avengers/) **[read]**                                                                                          | Stark "flicks the screen interface to display exploded content on holographic screens around him"; transparent screens read from both sides; reticles that "come in from different depths". |
| 29  | [HUDs+GUIs: Iron Man 3 HUD + GFX process reel](https://www.hudsandguis.com/2013/05/28/iron-man-3-hud-gfx-process-reel/) **[read]**                                                            | A "shelf device" that anchors other HUD graphics; curved lines; true 3D depth.                                                                                                              |
| 30  | [HUDs+GUIs: Iron Man HUD part 1](https://www.hudsandguis.com/2011/01/23/ironman-hud-part-1) **[read]**                                                                                        | The holographic prototype table; "all elements created by Tony Stark share a distinct design style".                                                                                        |
| 31  | [Sci-fi Interfaces: Iron Man HUD, a breakdown](https://scifiinterfaces.com/2015/07/01/iron-man-hud-a-breakdown/) **[read]**                                                                   | Five persistent icons along the bottom edge; head-tracked reticles while other elements stay locked; "complex layering and translucency".                                                   |
| 32  | [Hypebeast: the UI designs for Age of Ultron](https://hypebeast.com/2015/5/take-another-look-at-the-intricate-ui-designs-for-avengers-age-of-ultron) **[indexed]**                            | Gallery of Territory's screens.                                                                                                                                                             |
| 33  | [SolidSmack: the CAD interface design in Age of Ultron](https://www.solidsmack.com/cad/a-closer-look-at-the-cad-user-interface-design-in-the-new-avengers-age-of-ultron-movie/) **[indexed]** | Engineering-drawing and CAD conventions in Stark's lab screens.                                                                                                                             |
| 34  | [Before & Afters: oral history of Iron Man's original HUD](https://beforesandafters.com/2019/03/18/heads-up-the-oral-history-of-iron-mans-original-hud) **[indexed]**                         | Where the language started, in the first film.                                                                                                                                              |

## 2. The visual language

### 2.1 Two moods to reconcile

- **Iron Man 3 (Malibu workshop):** dense, layered, warm-cold. Cyan projections float in a dark room; the suit model often carries amber and gold highlights. Exploded parts orbit their assembly point. Everything feels physically lit: Cantina moved from "2D graphic elements in 3D space" to "a more 3D photo-real, holographic approach".
- **Avengers / Age of Ultron (the tower):** cleaner and brighter, built on glass. Transparent panels with lots of black negative space, read from both sides. Content "explodes" from one screen onto the surrounding screens.

**Our direction:** the workshop's depth and density for the Home "workbench", the tower's clean glass panels for reading pages (About, Projects). The Projects "explode" gesture comes from the tower.

### 2.2 Colour palette (derived)

| Token        | Hex       | Role                                          |
| ------------ | --------- | --------------------------------------------- |
| `--void`     | `#02070d` | Page background, the dark room                |
| `--deep`     | `#06121c` | Raised areas, panel fill base                 |
| `--haze`     | `#0b2233` | Volumetric haze, radial background glow       |
| `--grid`     | `#0f3347` | Faint grid and inactive strokes               |
| `--cyan-dim` | `#2e94bd` | Secondary strokes, inactive segments          |
| `--cyan`     | `#4fd2ff` | Primary hologram stroke and accent            |
| `--ice`      | `#9be7ff` | Readable data text, highlights                |
| `--core`     | `#e8fbff` | Hot white core of glowing lines and headings  |
| `--amber`    | `#ffb347` | Warm highlight, selection, focus of attention |
| `--orange`   | `#ff8a2a` | Strong warm accent (rare)                     |
| `--alert`    | `#ff4d5e` | Warnings and errors only                      |

Glass panels use `--deep` at 35–55 % opacity with a backdrop blur, and a 1px inner stroke of `--cyan` at about 25 %.

**Contrast:** `--ice` on `--void` is 14.7:1 and `--cyan` on `--void` 11.6:1, so both pass AA for body text. `--cyan-dim` (5.9:1 on `--void`, 4.7:1 on `--haze`) passes AA even for small micro-text. The glow is never what makes text legible.

### 2.3 Glow and bloom

- The films' glow is "glassy": a thin bright core with a soft falloff, not a fat neon blur. Reproduce it with two or three stacked shadows: a tight one (2–4px) at high opacity and a wide one (12–24px) at low opacity, in `--cyan`.
- Lines get a hot core: `--core` for the stroke itself and `--cyan` for the halo.
- Additive light: overlapping layers blend with `mix-blend-mode: screen` so that crossings brighten.
- Volumetric beams (from the Iron Man 3 "external HUD" projector): a faint conic or linear gradient cone under the Home hologram.
- Glow levels are tokens (`--glow-0` to `--glow-3`), so the `theme` command can turn them down.

### 2.4 Line weights

- Hairlines everywhere: 1px for structure, 0.5px (via SVG `vector-effect` or scaled strokes) for dense ticks and meshes, 2px only for primary arcs and active segments.
- Depth through weight: Cantina used Sketch and Toon to "vary line weights in space". Back layers are thinner and dimmer, front layers thicker and brighter.
- No full borders on panels: corner brackets (L-shaped, 8–16px legs) plus short edge ticks.

### 2.5 Typography

The films use squared, wide or condensed technical sans faces for labels and tight monospaced type for numbers. We use open-licence (SIL OFL) fonts, self-hosted through Fontsource and subsetted to Latin:

- **Display and labels: Rajdhani** (Indian Type Foundry). Squared, condensed, technical. Uppercase with wide tracking (0.12–0.2em) for labels; 500–600 weight for headings.
- **Body: Exo 2** (Natanael Gama). A technical sans that stays legible in paragraphs.
- **Data and micro-text: JetBrains Mono.** Tabular figures for readouts, coordinates and the terminal.

Micro-text ("greebles") is small (9–11px), uppercase, `--cyan-dim` or `--cyan` at reduced opacity, and always decorative (`aria-hidden`). Following Hansen, it must relate to what is on screen (real numbers about the site, the time, the page), not random characters.

### 2.6 Grid and layout

- A faint square grid (40–64px) with brighter major lines every 4 cells, fading towards the edges with a radial mask.
- Layouts are asymmetric but anchored: one hero object (the Home hologram, an exploded project) with satellite panels around it, linked by thin leader lines with an elbow and a dot at each end.
- A persistent bottom strip, like the five persistent icons of the suit HUD (Sci-fi Interfaces): here it becomes the status bar with time, locale and the assistant launcher.
- "Shelf" anchor (Iron Man 3 process reel): a horizontal baseline with ticks under the hero, used as a stage for readouts.

### 2.7 Recurring widgets

| Widget                  | Description                                                                                           |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| Segmented rings         | Concentric circles broken into arcs of different lengths, rotating at different speeds and directions |
| Reticles                | Circle plus four short inward ticks and a centre dot; brackets that close in on a target              |
| Tick rulers             | Straight or circular scales with minor and major ticks and tiny numbers                               |
| Radial gauges           | Partial arcs (e.g. 270°) with a filled value arc and a numeric readout                                |
| Scanning lines          | A bright line that sweeps a panel, leaving a fading trail                                             |
| Hex and triangle meshes | Faint fill pattern inside shapes and behind the wireframe model                                       |
| Wireframe models        | Line-only 3D objects that rotate slowly; exploded views with parts offset along their axes            |
| Orbital rings           | Tilted ellipses circling an object, with small nodes travelling along them                            |
| Bracket frames          | Corner L-shapes instead of borders, sometimes with a notch or a label tab                             |
| Micro-text greebles     | Tiny labels, IDs, coordinates and status words                                                        |
| Data tickers            | Rolling numbers, scrolling log lines, bar sparklines                                                  |
| Coordinate readouts     | Latitude and longitude, X/Y/Z values, timestamps                                                      |
| Network diagram         | Hansen's Circos-style diagnostic: nodes on a circle linked by curves, readable as a pattern           |

### 2.8 Depth and layering

- Three to five planes: background grid and haze; far decorative rings (dim, thin); main content (readable, sharpest); near foreground fragments (brighter, partly cropped).
- Everything stays in focus (in stereo the films could not rely on blur): depth comes from scale, brightness, line weight and parallax, not from `blur()` on content.
- Transparency is layered: panels let the layers behind show through, with a dark tint that keeps text readable (Torres: glass "needs tinting").

### 2.9 Motion

- **Materialise:** a panel appears from a horizontal line (scaleY 0 to 1), with two or three quick opacity flickers and a brief over-bright glow that settles. About 300–450ms, `cubic-bezier(0.16, 1, 0.3, 1)` (fast start, soft landing).
- **Spin-up:** rings rotate in from an offset angle and their segments draw on (`stroke-dashoffset`), staggered by 60–120ms from the centre outwards.
- **Ambient:** slow, continuous rotation (40–120s per turn) in opposite directions; scanning lines every few seconds; numbers ticking at irregular intervals so it never feels like a loop.
- **Explode:** content travels from its card to a larger panel while child parts fly outwards along their axes and settle (the tower's flick gesture plus the lab's exploded suit diagnostics).
- **Mode change:** a quick 180° spin, as in the Mark VII's switch to battle mode, used sparingly (e.g. the language toggle).
- **Constant activity:** Territory wanted screens "showing constant activity", but on a website it must be calm. Ambient motion stays slow and low-contrast, and none of it runs under `prefers-reduced-motion`.

## 3. What we will reproduce and how

| Film element                                                              | Web implementation                                                                                                                                            |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dark workshop with volumetric haze                                        | CSS radial gradients on `--void`, a faint SVG noise layer, one conic-gradient "projector beam"                                                                |
| Faint floor/wall grid                                                     | CSS `background-image` linear gradients with a radial `mask-image`                                                                                            |
| Glassy glow on lines and text                                             | Stacked `drop-shadow` / `text-shadow` from glow tokens; `mix-blend-mode: screen`                                                                              |
| Segmented rotating rings                                                  | Inline SVG circles with `stroke-dasharray`, rotated by CSS keyframes                                                                                          |
| Reticles and target brackets                                              | Inline SVG component with props for size, ticks and state                                                                                                     |
| Tick rulers and radial gauges                                             | SVG generated at build time in Astro components (ticks computed in the frontmatter)                                                                           |
| Glass panels with corner brackets                                         | A `Panel` component: translucent fill, `backdrop-filter`, brackets drawn with CSS pseudo-elements or SVG                                                      |
| Micro-text greebles and readouts                                          | Monospaced spans, `aria-hidden`, fed by real data (time, uptime, page metadata)                                                                               |
| Scanning line                                                             | CSS gradient bar animated with `transform: translateY`                                                                                                        |
| Hex mesh fill                                                             | SVG `<pattern>`                                                                                                                                               |
| Wireframe hologram (Mark 42 / suit assembly mood, but an original object) | One lazy-loaded Three.js scene on Home: a wireframe object of my own design (e.g. an exploded processor or neural-network core), with an SVG fallback         |
| Orbital rings with travelling nodes                                       | SVG ellipses with `offset-path` or SMIL-free CSS rotation of a group                                                                                          |
| Exploded project view (tower flick)                                       | View Transitions API (`transition:name`) from card to detail panel, with parts animated outwards in CSS                                                       |
| Boot-up sequence (Mark 42 boot)                                           | Small inline script and CSS: text lines spooling, rings drawing on, panels materialising; skipped under reduced motion and after the first visit in a session |
| Network diagnostic (Circos-style)                                         | SVG generated at build time from the skills collection: skills as nodes on a circle, linked by category                                                       |
| Parallax of hologram layers                                               | `pointermove` handler setting CSS variables, `transform: translate3d` per plane, disabled for reduced motion                                                  |
| Persistent bottom HUD strip                                               | Fixed status bar component: local time in Modena, uptime, locale, assistant launcher                                                                          |

## 4. What we will not do

- No film stills, logos, the suit or helmet silhouette, or the arc reactor used as a logo.
- One deliberate exception, chosen by the site owner: the assistant is called J.A.R.V.I.S. as a recognisable homage. Its lines are original and no film dialogue is quoted. The name lives only in `src/i18n/*.ts` and `src/lib/assistant/prompt.ts`, so it is a two-file change if it ever has to go.
- No random "hacker" text: every readout means something.
- No blur-based depth on readable content, no glow that hides the text, no motion that cannot be turned off.
