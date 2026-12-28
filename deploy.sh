#!/bin/sh
# Copy the app to a server and restart it: ./deploy.sh [ssh-host]. Fonts are needed once: see README.
set -eu
cd "$(dirname "$0")"
tar -cz --owner=0 --group=0 *.mjs index.html package.json package-lock.json emoj.service art |
  ssh "${1:-vultr}" 'set -eu
    mkdir -p /opt/emoj && cd /opt/emoj && tar -xz
    npm ci --omit=dev --no-audit --no-fund
    install -m 644 emoj.service /etc/systemd/system/emoj.service
    systemctl daemon-reload && systemctl enable -q emoj && systemctl restart emoj
    for i in 1 2 3 4 5 6 7 8 9 10; do curl -fsS -o /dev/null http://127.0.0.1:8031/ 2>/dev/null && echo "emoj is up" && exit 0; sleep 1; done
    journalctl -u emoj -n 20 --no-pager; exit 1'
