#!/bin/sh
# Publish the last commit to chamomile.studio.
# Usage: ./deploy.sh
# 1. Backs up the live site on the server.
# 2. Copies the committed files (not notes, scripts or uncommitted work).
set -e
SERVER="opera-vps"   # SSH key login (see ~/.ssh/config)

cd "$(dirname "$0")"
# Only publish what is committed and pushed, so GitHub and the live site always match.
if [ -n "$(git status --porcelain)" ]; then echo "Commit your changes first."; exit 1; fi
if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then echo "Run git push first."; exit 1; fi
ssh "$SERVER" 'mkdir -p ~/backups && tar czf ~/backups/chamomile-$(date +%F-%H%M).tgz -C /var/www chamomile.studio'
rm -rf /tmp/chamomile-release && mkdir /tmp/chamomile-release
git archive HEAD | tar -x -C /tmp/chamomile-release
rsync -av --exclude='*.md' --exclude='*.sh' --exclude='scripts/' --exclude='.git*' \
  /tmp/chamomile-release/ "$SERVER":/var/www/chamomile.studio/
echo "Done. Check https://chamomile.studio"
