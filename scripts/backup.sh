#!/bin/sh
set -eu
umask 077

cd "$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)"

compose() {
  docker compose --env-file .env.prod -f docker-compose.prod.yml "$@"
}

mkdir -p backups
timestamp=$(date -u +%Y-%m-%d_%H-%M-%S)
temporary_backup=$(mktemp "backups/.tuda-${timestamp}.XXXXXXXX")
trap 'rm -f -- "$temporary_backup"' EXIT
trap 'exit 1' HUP INT TERM

compose exec -T db sh -ec '
  pg_dump --format=custom --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"
' > "$temporary_backup"

# Check that PostgreSQL recognizes the archive before publishing it.
compose exec -T db pg_restore --list < "$temporary_backup" > /dev/null

backup_file="backups/tuda-${timestamp}-${temporary_backup##*.}.dump"
mv -- "$temporary_backup" "$backup_file"
find backups -maxdepth 1 -type f -name 'tuda-*.dump' -mmin +10080 -delete
printf 'Backup saved: %s\n' "$backup_file"
