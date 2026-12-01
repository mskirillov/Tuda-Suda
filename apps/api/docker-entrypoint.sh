#!/bin/sh
set -eu

DATABASE_URL="$(node -e '
  const { POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB } = process.env;
  const user = encodeURIComponent(POSTGRES_USER);
  const password = encodeURIComponent(POSTGRES_PASSWORD);
  const database = encodeURIComponent(POSTGRES_DB);
  process.stdout.write(`postgresql://${user}:${password}@db:5432/${database}?schema=public`);
')"
export DATABASE_URL

exec "$@"
