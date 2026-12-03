# Chamomile release checklist

1. Check the review copy locally with `python3 scripts/check-site.py`. Open the homepage at desktop and narrow widths; test the flower switch and gallery, journal, and library discoveries.
2. Review GitHub changes and image credits. Merge only after the site owner has approved the release. Do not upload private records, private photographs, source clipart files or full-size originals.
3. In the authenticated server session, verify the site root is `/var/www/chamomile.studio`. Create a timestamped backup outside the web root. Download the reviewed GitHub commit archive (use its exact commit SHA, not an unreviewed branch), unpack into a temporary directory, and copy only the static website files into the existing root. Do not delete unrelated server files or expose backups.
4. Confirm the public homepage and all six main pages work, fetch the expected CSS/JS and images, and compare the live files with the reviewed commit. If necessary restore from the backup.

The hosting server has nginx and currently deploys separately from GitHub. No passwords or keys belong in this repository. An automated deployment would require an explicitly approved, restricted deployment identity rather than sharing root access.
