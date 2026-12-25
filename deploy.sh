#!/bin/sh
# Publish the last commit to chamomile.studio.
# Usage: ./deploy.sh
# 1. Saves the live site to a private backup on this Mac (the newest three are kept).
# 2. Copies the committed files (not notes, scripts or uncommitted work).
set -e
SERVER="opera-vps"   # SSH key login (see ~/.ssh/config)

cd "$(dirname "$0")"
# Only publish what is committed and pushed, so GitHub and the live site always match.
if [ -n "$(git status --porcelain)" ]; then echo "Commit your changes first."; exit 1; fi
if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then echo "Run git push first."; exit 1; fi
# Never publish a broken site: links, images, anchors, then the Notebook and Study desk tests.
python3 scripts/check-site.py || { echo "Site check failed. Nothing was published."; exit 1; }
node scripts/test-notebook.js >/dev/null || { echo "Notebook tests failed. Nothing was published."; exit 1; }
TZ=America/Los_Angeles node scripts/test-study.js >/dev/null || { echo "Study tests failed. Nothing was published."; exit 1; }
# Stream the backup to the Mac so a release needs no archive space on the VPS.
backup_dir="$HOME/Opera/Archive/chamomile-live"
mkdir -p "$backup_dir"
backup=$(mktemp "$backup_dir/chamomile-$(date +%Y%m%d-%H%M%S).XXXXXX")
release=$(mktemp -d)
trap 'rm -f "$backup"; rm -rf "$release"' EXIT
trap 'exit 1' HUP INT TERM
ssh "$SERVER" 'tar czf - -C /var/www chamomile.studio' > "$backup"
gzip -t "$backup"
tar -tzf "$backup" > /dev/null
mv "$backup" "$backup.tgz"
echo "Backup saved to $backup.tgz"

git archive -o "$release/site.tar" HEAD
mkdir "$release/site"
tar -xf "$release/site.tar" -C "$release/site"
rsync -av --checksum --exclude='*.md' --exclude='*.sh' --exclude='scripts/' --exclude='.git*' \
  "$release/site/" "$SERVER":/var/www/chamomile.studio/
# Keep the three newest automatic backups, pruning only after a successful release.
# Rename a backup to milestone-<name>.tgz to keep it permanently.
ls -1t "$backup_dir"/chamomile-*.tgz 2>/dev/null | tail -n +4 | while read -r old; do rm -f "$old"; done
echo "Done. Check https://chamomile.studio"
