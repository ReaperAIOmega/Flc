#!/usr/bin/env bash
# Installs the dependencies the sign generator needs, then links them in.
# They live in /opt because the site's /home volume is small; re-run this after
# the computer is rebuilt (everything outside /home is reset).
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p /opt/flc-signs
cd /opt/flc-signs
[ -f package.json ] || echo '{ "name": "flc-signs", "private": true, "type": "module" }' > package.json
npm install --no-audit --no-fund qrcode@1.5.4 @resvg/resvg-js@2.6.2 sharp@0.34.2 jsqr@1.4.0
ln -sfn /opt/flc-signs/node_modules "$SCRIPT_DIR/node_modules"
echo "sign generator deps ready — run: node scripts/make-signs.mjs"
