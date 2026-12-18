# Copilot instructions: chamomile.studio

Roman Sokół's personal website: photography, journal, library, vocation, projects and small browser-only tools. Read `README.md` and `DESIGN.md` first.

## Structure
- Pages are the top-level `.html` files; journal entries in `blog/`; concept pages in `projects/<name>/index.html` (self-contained, placeholder names only).
- Styles: `style.css` (all pages), `geometry.css` (layout), `photos.css` (photos and section-heading images), `home.css` (homepage). Page-specific tools have their own CSS and JS (`notebook.*`, `study.*`, `srs.js`, `physical-culture.*`).
- Images in `assets/images/` as WebP; films in `assets/media/`.
- When a CSS or JS file changes, bump its `?v=` query in every page that links it.

## Browser-only tools
- Notebook (`notebook.js`, key `chamomile-notebook-v1`), Study desk (`study.js` + `srs.js`, key `chamomile-study-v1`) and Physical Culture (`chamomile-physical-culture-v2`) store data only in localStorage.
- Preserve stored formats and backward compatibility: never remove fields, kinds or catalogue names that old records use. Writes re-read storage first so two tabs cannot overwrite each other; keep it that way.
- Keep logic in pure functions and extend the Node tests.

## Checks before committing
    python3 scripts/check-site.py
    node scripts/test-notebook.js
    TZ=America/Los_Angeles node scripts/test-study.js

## Keep
- The homepage, its party-scene easter egg, the gammadion mark, fonts (EB Garamond, Shippori Mincho, IBM Plex Mono) and palette: paper `#f0ede4`, ink `#252a25`, forest `#304e3e`, ember `#75392b`, border `#c9cbbd`.
- Friends' and family businesses appear only as concepts under placeholder names until they agree.

## How Roman works (applies to every repository)

- Plain HTML, CSS and vanilla JavaScript. No frameworks, build steps, package managers, trackers or remote databases unless he asks for one. Files must stay easy to edit by hand.
- Prefer the simplest change that does the job. Keep edits small and focused, follow the conventions already in the file, and do not restyle or rewrite unrelated parts.
- Accessibility: semantic HTML, keyboard access, visible focus, 44 px touch targets, WCAG 2.2 AA contrast, and respect `prefers-reduced-motion`.
- Privacy: nothing from the private repositories (florilegium, koliada, studio-templates) or from any `Personal/` folder goes into a public repository. Do not add analytics or third-party requests.
- Honesty: never invent testimonials, clients, metrics, members, partners, funding, citations, quotations or etymologies. Clinical, fire-service and other operational content is study material, not protocol.
- Writing: Roman writes his own prose. When you draft wording, keep it plain, mark it as a draft in an HTML comment, and do not overwrite text he has written.
- Never push, deploy or delete files on the server. He runs `git push` and `./deploy.sh` himself after reviewing.
