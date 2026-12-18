# chamomile.studio

My personal website: photography, journal, library, vocation and projects.
Plain HTML and CSS. No build step: open `index.html` in a browser to preview.

## Where things are

- How the site should look, and the building blocks: `DESIGN.md`.

- Pages: the `.html` files at the top level; journal entries in `blog/`.
- Images and films: `assets/`.
- Styles: `style.css` (every page), `geometry.css` (layout and spacing),
  `photos.css` (photo, film and gallery pages), `home.css` (homepage only).
- Each page has comments near the top saying what to edit where.
- Colours: the variables at the top of `style.css`. The "Night paper" block at the end of
  `style.css` gives inner pages a dark version when the visitor's device is set to dark.
  The homepage keeps its own day and night scenes.
- Section-page photographs (the small print beside each title) are set near the end of
  `photos.css`, one line per page.
- When you change a stylesheet, change its `?v=` date in the pages so browsers fetch the new one.

## Publishing

Preview first: `python3 scripts/serve-preview.py`, then open http://localhost:8000/

1. `python3 scripts/check-site.py` checks links, images and anchors.
2. `git add -A && git commit -m "what I changed" && git push`
3. `./deploy.sh` backs up the live site, then copies the last pushed commit to the server.
4. If you deleted or renamed files, remove them on the server too:
   `ssh opera-vps 'cd /var/www/chamomile.studio && rm -f OLD-FILE'`

## Rules

- Friends' and family businesses appear only as concepts under placeholder names until they agree.
- Nothing from `Personal/` or the private repositories belongs here.
- Photo credits live on the About page.
