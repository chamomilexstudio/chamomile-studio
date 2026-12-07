#!/bin/sh
# Publish the last commit to chamomile.studio.
# Usage: ./deploy.sh
# 1. Backs up the live site on the server.
# 2. Copies the committed files (not notes, scripts or uncommitted work).
set -e
SERVER="root@chamomile.studio"   # <- edit once: your SSH login

cd "$(dirname "$0")"
ssh "$SERVER" 'mkdir -p ~/backups && tar czf ~/backups/chamomile-$(date +%F-%H%M).tgz -C /var/www chamomile.studio'
rm -rf /tmp/chamomile-release && mkdir /tmp/chamomile-release
git archive HEAD | tar -x -C /tmp/chamomile-release
rsync -av --exclude='*.md' --exclude='*.sh' --exclude='scripts/' --exclude='.git*' \
  /tmp/chamomile-release/ "$SERVER":/var/www/chamomile.studio/
echo "Done. Check https://chamomile.studio"
