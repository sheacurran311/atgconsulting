#!/usr/bin/env bash
set -euo pipefail

base_ref="${1:?Pass the checked-out PR base commit or main ref}"
root="$(git rev-parse --show-toplevel)"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
fixture_dir="$root/scripts/db-replay"
schema_path="artifacts/api-server/prisma/schema.prisma"
git show "$base_ref:$schema_path" > "$scratch/main.prisma"
cd "$root/artifacts/api-server"

# The earlier feature schema was delivered via Prisma schema pushes. Generate only
# that additive bridge, then apply the committed migrations in order against real rows.
sed -E '/^[[:space:]]+refundEvents[[:space:]]+QuoteRefundEvent/d; /^model QuoteRefundEvent \{/,/^}/d; /^[[:space:]]+contentSha256 String\?/d; /^[[:space:]]+specification(Id|Version|Stage)[[:space:]]/d; /snapshots[[:space:]]+FitCallRevision/d; /^model FitCallRevision \{/,/^}/d' \
  prisma/schema.prisma > "$scratch/pre-migrations.prisma"
corepack pnpm exec prisma migrate diff --from-schema-datamodel "$scratch/main.prisma" \
  --to-schema-datamodel "$scratch/pre-migrations.prisma" --script > "$scratch/additive-bridge.sql"
if grep -Eiq '(^|[[:space:]])(drop|truncate|rename)([[:space:]]|$)' "$scratch/additive-bridge.sql"; then
  echo "The main-to-feature bridge is no longer additive. Review it before applying migrations." >&2
  exit 1
fi

# Replay only on the disposable database created for this verification job.
corepack pnpm exec prisma db push --skip-generate --schema "$scratch/main.prisma"
corepack pnpm exec prisma db execute --schema prisma/schema.prisma --file "$fixture_dir/seed.sql"
corepack pnpm exec prisma db execute --schema prisma/schema.prisma --file "$scratch/additive-bridge.sql"
for migration in prisma/migrations/20*/migration.sql; do
  corepack pnpm exec prisma db execute --schema prisma/schema.prisma --file "$migration"
done
corepack pnpm exec prisma db execute --schema prisma/schema.prisma --file "$fixture_dir/verify.sql"
echo "PASS: main-to-feature replay retained legacy tenant, action, document, agreement, fit-call, payment and prospect records."
