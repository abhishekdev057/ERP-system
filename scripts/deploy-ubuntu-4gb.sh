#!/usr/bin/env bash
set -euo pipefail

APP_NAME="${APP_NAME:-nexora-app}"
APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
PORT="${PORT:-3000}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${PORT}/api/health?deep=1}"

cd "$APP_DIR"

if [[ ! -f ".env" ]]; then
  echo "Missing .env in $APP_DIR"
  echo "Create it from .env.production.example before deploying."
  exit 1
fi

mkdir -p public/uploads .nexora-cache backups logs

export NODE_ENV=production
export NEXT_TELEMETRY_DISABLED=1
export PORT
export HEALTH_URL

CURRENT_NODE=$(node -v | cut -d 'v' -f 2 | cut -d '.' -f 1)
if [ "$CURRENT_NODE" -lt 22 ]; then
  echo "Upgrading Node.js to version 22..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
  sudo apt-get install -y nodejs
fi

if ! command -v ffmpeg >/dev/null 2>&1 || ! command -v ffprobe >/dev/null 2>&1; then
  echo "Installing FFmpeg for Documents & Media video compression..."
  sudo apt-get update
  sudo apt-get install -y ffmpeg
fi

echo "Installing dependencies..."
if ! command -v yarn >/dev/null 2>&1; then
  echo "Yarn not found, installing globally..."
  sudo npm install -g yarn
fi
yarn install --frozen-lockfile --production=false

echo "Syncing Prisma schema..."
yarn db:push

echo "Building production app..."
yarn build

if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  echo "Reloading PM2 app $APP_NAME..."
  pm2 startOrGracefulReload ecosystem.config.cjs --only "$APP_NAME" --update-env
else
  echo "Starting PM2 app $APP_NAME..."
  pm2 start ecosystem.config.cjs --only "$APP_NAME" --update-env
fi

pm2 save

echo
echo "Deployment complete."
echo "Health: $HEALTH_URL"
echo "Logs: $APP_DIR/logs"
