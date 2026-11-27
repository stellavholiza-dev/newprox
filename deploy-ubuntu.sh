#!/usr/bin/env bash
set -euo pipefail

if ! command -v node >/dev/null 2>&1; then
  echo 'Node.js is not installed. Install Node.js 20+ (22 recommended), then rerun this script.' >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node.js 20+ required; found $(node -v). Upgrade Node.js, then rerun." >&2
  exit 1
fi

if [ ! -f .env ]; then
  cp .env.example .env
  echo 'Created .env from .env.example. Review it before starting the proxy.'
fi
npm install --omit=dev
npm run check
printf '\nInstall complete. Review .env, then start with: sudo npm start\n'
