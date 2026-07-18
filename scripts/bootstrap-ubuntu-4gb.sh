#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "Run this script with sudo."
  exit 1
fi

APP_USER="${APP_USER:-$SUDO_USER}"
APP_DIR="${APP_DIR:-/var/www/nexora}"

if [[ -z "${APP_USER:-}" ]]; then
  echo "APP_USER could not be resolved. Run with: sudo APP_USER=<linux-user> $0"
  exit 1
fi

apt-get update
apt-get install -y ca-certificates curl git build-essential nginx ffmpeg

if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

npm install -g pm2

mkdir -p "$APP_DIR"
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"

systemctl enable nginx
systemctl restart nginx

echo
echo "Base server bootstrap complete."
echo "Next:"
echo "1. Clone the repo into $APP_DIR as $APP_USER"
echo "2. Run: bash scripts/install-puppeteer-deps-ubuntu.sh"
echo "3. Copy .env.production.example to .env and fill secrets"
echo "4. Run: bash scripts/deploy-ubuntu-4gb.sh"
