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

if [ "${MIGRATE_ON_START:-true}" = "true" ]; then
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
else
  echo "[slotwise] MIGRATE_ON_START is not true, skipping migrations"
fi

# Demo deployments seed sample tenants on first boot. Client deployments never
# seed demo data unless explicitly asked.
seed="${SEED_ON_START:-}"
if [ -z "$seed" ]; then
  if [ "${SITE_MODE:-demo}" = "client" ]; then
    seed=false
  else
    seed=true
  fi
fi

if [ "$seed" = "true" ]; then
  if [ "${SITE_MODE:-demo}" = "client" ] && [ "${ALLOW_DEMO_SEED:-}" != "true" ]; then
    echo "[slotwise] refusing to load demo seed data in client mode"
  elif node scripts/docker-seed-check.mjs; then
    echo "[slotwise] empty database, loading demo data"
    pnpm db:seed
  else
    echo "[slotwise] existing data found, skipping seed"
  fi
else
  echo "[slotwise] SEED_ON_START is not true, skipping seed"
fi

echo "[slotwise] starting on port ${PORT:-3000}"
exec "$@"
