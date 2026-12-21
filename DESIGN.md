# Chamomile design system

How the site looks and why, in one page. For anyone editing the site: me, Claude, Eilene or Sophia.
The reasons behind it (what my Eagle library and reading show) are in Florilegium:
`Projects/Chamomile/Identity-and-Design.md`.

## The idea

A personal commonplace book: warm paper, real photographs shown like prints, plain words.
Quiet, but not empty. Things from my own life (road, camp, cabin, church, work, wool, books)
matter more than decoration. Composition leans on symmetry and iconography: centred, frontal,
balanced like an icon or a well-set page, with sacred art as an influence rather than a costume.

## Colour

Set once at the top of `style.css`. Never type a colour into a page; use the variable.

| Role | Day | Night | Variable |
|---|---|---|---|
| Paper (background) | `#f0ede4` | `#212922` | `--paper` |
| Ink (text) | `#252a25` | `#ece4cf` | `--ink` |
| Soft ink (subheads) | `#41473f` | `#d2c9b2` | `--ink-soft` |
| Faint ink (captions, labels) | `#555e51` | `#aaa38f` | `--ink-faint` |
| Links | `#75392b` ember | `#e9a27d` | `--ember` |
| Accent (marks, rules) | `#9a6227` gold | `#e2b571` | `--gold` |
| Green labels | `#304e3e` forest | `#bdd1b4` | `--forest` |
| Lines | `#c9cbbd` | `#3d473f` | `--border` |

Night colours apply automatically when the visitor's device is set to dark (the "Night paper"
block at the end of `style.css`). The homepage has its own day and night scenes in `home.css`.

Rule: warm and muted; one accent at a time. No gradients, no neon, no pure black or white.

## Type

| Use | Font | Variable |
|---|---|---|
| Titles and headings | Shippori Mincho | `--font-display` |
| Reading text | EB Garamond | `--font-body` |
| Labels, dates, captions, navigation | IBM Plex Mono, small | `--font-mono` |

Reading width is about 66 characters (`--measure`). Headings are balanced and paragraphs avoid
single-word last lines (already set in `style.css`).

## Space

One 8px scale in `geometry.css`: `--space-small` 8px, `--space-medium` 16px, `--space-large` 32px,
`--space-section` 48px (32px on phones). Use these, not new numbers.

## Building blocks

| Block | Where | Notes |
|---|---|---|
| Frame: wordmark, eight-link navigation, footer | every inner page; `geometry.css` | Copy the header and footer from an existing page. Mark the current page with `aria-current="page"`. |
| Section title with print | `<h1 class="section-heading section-heading--NAME">` | The small photograph beside the title. Add one line for a new page near the end of `photos.css`: `--section-photo: url(...)` and `--photo-focus`. Photographs are shown whole: never faded or blurred. |
| Section index (links to parts of a page) | `<nav class="section-index">` | Short labels, in the order of the page. |
| Quotation box | `<div class="quote-section">` in the Library | Author and source under every quotation. |
| Project card | `.project-index` on Projects | Each card has its own colour pair, set in `projects.html`. Check its contrast. |
| Track list | `.track-list` on Listen | Official links only; no autoplay. |
| Photographs and films | `photos.css` | Natural proportions, plain captions, original files kept on the Mac. |
| Related links at the end | `<p class="room-crosslink">` | One line. |

## Rules

1. My words and my photographs. No invented first-person text; no stock photo passed off as mine. Credit others on the About page. Images I may use besides my own: the credited Pexels collections (Ron Lach's Summer Story, cottonbro studio) and vernacular photographs I own, credited as anonymous. Never images from Eagle or Pinterest.
2. A photograph is a print: sharp, whole, with a plain caption. No washes, filters or fake grain.
3. Marks and signs (the asterisk, the daisy, folk signs) are used rarely and must mean something.
4. Plain HTML and CSS. A script only when a page needs it to work. No frameworks.
5. Every link and button works with a keyboard, text passes contrast in both day and night, and video never plays by itself.
6. Friends' businesses stay concepts with placeholder names until they agree. Nothing from `Personal/`.

## Ornament: say which kind it is

Every border, sign or pattern we use should be one of the first three kinds. Decide which before using it, and describe it that way.

| Kind | What it is | What it needs | How to describe it |
|---|---|---|---|
| Documented traditional motif | Copied faithfully from a real object | Object, place, approximate date, where it is held or who made it, a link or citation, and permission to use it | "Border from a woven rushnyk, Middle Polissia, late 19th century, [museum and number]" |
| Historically informed interpretation | My own drawing, based on sources I studied | The sources, and what I changed | "Drawn by me after [source]; colours and spacing are mine" |
| Original contemporary ornament | Work we actually made ourselves | We know who made it and how; no historical claim | "Original ornament, drawn by [name], [year]" |
| Unattributed | We can't verify where it came from | Avoid it; if it stays, say plainly that the origin is unknown | "Unattributed decorative border" |

- Not knowing the source doesn't make something original. If we can't verify the origin, call it unattributed or don't use it. Never call it traditional, folk, Polissian or Ukrainian.
- If AI drew it, say so.
- Don't state what a motif means unless a source says so. Say whose reading it is.
- Look up a sign's other meanings before using it.
- Keep the source beside the file: a comment in the SVG or CSS, or a line in the README.
- Studying an object is not permission to reproduce it. Check the museum's terms or ask the maker.

## Before publishing

1. Preview: `python3 scripts/serve-preview.py`, then http://localhost:8000/ in light and dark.
2. `python3 scripts/check-site.py`
3. If a CSS or JS file changed, update its `?v=` date in the pages.
4. Commit, push, `./deploy.sh`.
