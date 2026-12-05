#!/usr/bin/env bash
# Import Dokploy blueprints as unreviewed listings.
#   scripts/import-dokploy.sh uptime-kuma plausible
# Needs: opencult, gh (for license lookup), jq, git.
set -euo pipefail
[ $# -gt 0 ] || { echo "usage: $0 <blueprint-id>..." >&2; exit 2; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git clone -q --depth 1 --filter=blob:none --sparse https://github.com/Dokploy/templates.git "$work/templates"
(cd "$work/templates" && git sparse-checkout set $(printf 'blueprints/%s ' "$@"))

for id in "$@"; do
  bp="$work/templates/blueprints/$id"
  if [ ! -f "$bp/meta.json" ]; then echo "skip $id: no such blueprint" >&2; continue; fi
  repo=$(jq -r '.links.github // empty' "$bp/meta.json" | sed -E 's#^https://github.com/##; s#/$##')
  license=NOASSERTION
  if [ -n "$repo" ]; then
    license=$(gh api "repos/$repo" --jq '.license.spdx_id // "NOASSERTION"' 2>/dev/null || echo NOASSERTION)
  fi
  opencult import dokploy "$bp" --out "listings/$id" --license "$license"
done
