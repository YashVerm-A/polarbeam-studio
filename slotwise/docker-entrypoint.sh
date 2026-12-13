#!/bin/sh
set -eu

# Render exposes the public origin as RENDER_EXTERNAL_URL. Auth.js and the
# message links need a stable origin, so use it when APP_URL/NEXTAUTH_URL are
# not set explicitly (for example on a custom domain).
if [ -n "${RENDER_EXTERNAL_URL:-}" ]; then
  export NEXTAUTH_URL="${NEXTAUTH_URL:-$RENDER_EXTERNAL_URL}"
  export APP_URL="${APP_URL:-$RENDER_EXTERNAL_URL}"
  echo "[slotwise] public origin ${APP_URL}"
fi

echo "[slotwise] applying database migrations"
attempt=1
until pnpm prisma migrate deploy; do
  if [ "$attempt" -ge 30 ]; then
    echo "[slotwise] database never became ready" >&2
    exit 1
  fi
  attempt=$((attempt + 1))
  echo "[slotwise] waiting for Postgres (attempt $attempt/30)"
  sleep 2
done

if [ "${SEED_ON_START:-true}" = "true" ]; then
  if node scripts/docker-seed-check.mjs; then
    echo "[slotwise] empty database, loading demo data"
    pnpm db:seed
  else
    echo "[slotwise] existing data found, skipping seed"
  fi
fi

echo "[slotwise] starting on port ${PORT:-3000}"
exec "$@"
