<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/OpenCult/opencult/main/brand/assets/logo/lockup-white.svg">
  <img src="https://raw.githubusercontent.com/OpenCult/opencult/main/brand/assets/logo/lockup.svg" alt="OpenCult" width="228" height="48">
</picture>

# Registry

The catalog behind [opencult.org](https://opencult.org): one directory per listing, each with an `opencult.toml` manifest ([spec](https://github.com/OpenCult/opencult/blob/main/docs/03-template-spec.md)).

```
listings/
  umami/
    opencult.toml
    docker-compose.yml
```

On every push to `main`, CI validates every listing and publishes the catalog index to GitHub Pages as `index.json`. The website, the CLI and the desktop app read that file.

## Use a listing

```sh
opencult deploy listings/umami          # run it locally with Docker Compose
opencult plan listings/umami            # just see what would be deployed
```

Install the CLI: `npx opencult`, `cargo install opencult`, or a binary from [releases](https://github.com/OpenCult/opencult/releases).

## Add a listing

1. **From a Dokploy template:** `scripts/import-dokploy.sh <blueprint-id>...` (needs `opencult`, `gh` and `jq`). It fills in the license from the project's GitHub repo and marks the listing `data = "unreviewed"`.
2. **By hand:** copy a listing, edit `opencult.toml`, keep the directory name equal to `listing.id`.
3. Run `opencult validate listings` and, for compose listings, `opencult deploy listings/<id> --dry-run`.
4. Open a pull request. The template asks for the charter review.

## Review: what "listed" means

A listing may only claim what someone checked ([charter](https://github.com/OpenCult/opencult/blob/main/docs/01-charter.md)):

- **License**: OSI-approved, matches the project's repo.
- **Cost**: the self-hosted version is fully usable with no paid unlock.
- **Data**: `no-data`, `opt-in` or `disclosed` only after checking telemetry defaults and what the app sends home. Until then it stays `unreviewed`, and the site says so.

Imported listings start unreviewed on purpose: an import copies a deploy recipe, not a verdict.
