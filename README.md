# chamomile.studio

My personal website: photography, journal, library, vocation and projects.
Plain HTML and CSS. No build step: open `index.html` in a browser to preview.

## Where things are

- Pages: the `.html` files at the top level; journal entries in `blog/`.
- Images and films: `assets/`.
- Styles: `style.css` (every page), `geometry.css` (layout and spacing),
  `photos.css` (photo, film and gallery pages), `home.css` (homepage only).
- Each page has comments near the top saying what to edit where.

## Publishing

1. `python3 scripts/check-site.py` checks links, images and anchors.
2. `git add -A && git commit -m "what I changed" && git push`
3. `./deploy.sh` backs up the live site, then copies the last pushed commit to the server.
4. If you deleted or renamed files, remove them on the server too:
   `ssh opera-vps 'cd /var/www/chamomile.studio && rm -f OLD-FILE'`

## Rules

- Friends' and family businesses appear only as concepts under placeholder names until they agree.
- Nothing from `Personal/` or the private repositories belongs here.
- Photo credits live on the About page.
