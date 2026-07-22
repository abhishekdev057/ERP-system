#!/usr/bin/env bash
set -euo pipefail

APP_NAME="${APP_NAME:-nexora-app}"
APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
PORT="${PORT:-3000}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${PORT}/api/health?deep=1}"
RELEASE_ROOT="${NEXT_RELEASE_ROOT:-$APP_DIR/.next-releases}"
BUILD_DIR="$APP_DIR/.next-build"

cd "$APP_DIR"

if [[ ! -f ".env" ]]; then
  echo "Missing .env in $APP_DIR"
  echo "Create it from .env.production.example before deploying."
  exit 1
fi

mkdir -p public/uploads .nexora-cache backups logs
mkdir -p "$RELEASE_ROOT"

case "$RELEASE_ROOT" in
  "$APP_DIR"/*) ;;
  *)
    echo "NEXT_RELEASE_ROOT must be inside $APP_DIR"
    exit 1
    ;;
esac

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

RELEASE_ID="$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short HEAD)"
RELEASE_DIR="$RELEASE_ROOT/$RELEASE_ID"
RELATIVE_RELEASE_DIR="${RELEASE_DIR#"$APP_DIR/"}"
test ! -e "$RELEASE_DIR"

cleanup_failed_release() {
  if [[ -d "$BUILD_DIR" ]]; then
    rm -rf -- "$BUILD_DIR"
  fi
  if [[ -d "$RELEASE_DIR" && ! -f "$RELEASE_DIR/BUILD_ID" ]]; then
    rm -rf -- "$RELEASE_DIR"
  fi
}
trap cleanup_failed_release ERR

if [[ -e "$BUILD_DIR" ]]; then
  rm -rf -- "$BUILD_DIR"
fi
echo "Building production app in isolated .next-build..."
NEXT_DIST_DIR=".next-build" yarn build
test -f "$BUILD_DIR/BUILD_ID"
mv "$BUILD_DIR" "$RELEASE_DIR"
test -f "$RELEASE_DIR/BUILD_ID"
trap - ERR

PREVIOUS_DIST_DIR=".next"
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  PREVIOUS_DIST_DIR="$(pm2 jlist | node -e '
    const fs = require("fs");
    const name = process.argv[1];
    const apps = JSON.parse(fs.readFileSync(0, "utf8"));
    const app = apps.find((item) => item.name === name);
    const env = app?.pm2_env?.env || app?.pm2_env || {};
    process.stdout.write(String(env.NEXT_DIST_DIR || ".next"));
  ' "$APP_NAME")"
fi

if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  echo "Gracefully handing traffic to $RELATIVE_RELEASE_DIR..."
  NEXT_DIST_DIR="$RELATIVE_RELEASE_DIR" pm2 startOrGracefulReload ecosystem.config.cjs --only "$APP_NAME" --update-env
else
  echo "Starting PM2 app $APP_NAME..."
  NEXT_DIST_DIR="$RELATIVE_RELEASE_DIR" pm2 start ecosystem.config.cjs --only "$APP_NAME" --update-env
fi

health_ready=0
for attempt in $(seq 1 90); do
  if curl --fail --silent --show-error "$HEALTH_URL" >/dev/null; then
    health_ready=1
    break
  fi
  sleep 1
done

if [[ "$health_ready" != "1" ]]; then
  echo "New release failed health checks; restoring $PREVIOUS_DIST_DIR"
  NEXT_DIST_DIR="$PREVIOUS_DIST_DIR" pm2 startOrGracefulReload ecosystem.config.cjs --only "$APP_NAME" --update-env
  exit 1
fi

pm2 save

mapfile -t release_dirs < <(find "$RELEASE_ROOT" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\n' | sort -nr | cut -d' ' -f2-)
if (( ${#release_dirs[@]} > 3 )); then
  for stale_release in "${release_dirs[@]:3}"; do
    case "$stale_release" in
      "$RELEASE_ROOT"/*) rm -rf -- "$stale_release" ;;
    esac
  done
fi

echo
echo "Deployment complete."
echo "Release: $RELATIVE_RELEASE_DIR"
echo "Health: $HEALTH_URL"
echo "Logs: $APP_DIR/logs"
