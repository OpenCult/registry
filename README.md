<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/OpenCult/opencult/main/brand/assets/logo/lockup-white.svg">
  <img src="https://raw.githubusercontent.com/OpenCult/opencult/main/brand/assets/logo/lockup.svg" alt="OpenCult" width="228" height="48">
</picture>

# OpenCult registry

The catalog of tools shown on [opencult.org](https://opencult.org) and used by the [`opencult` CLI](https://github.com/OpenCult/opencult). Each tool has a folder here with an `opencult.toml` file that describes it and how to get it.

[![CI](https://github.com/OpenCult/registry/actions/workflows/ci.yml/badge.svg)](https://github.com/OpenCult/registry/actions/workflows/ci.yml)

## Use the catalog

Browse it on [opencult.org](https://opencult.org), or use the CLI:

```sh
opencult search analytics
opencult info umami
opencult deploy umami
```

To read the catalog from your own code, fetch the index:

```
https://opencult.github.io/registry/index.json
```

Each entry has a `path` and a `files` list. The files are published next to the index, at `https://opencult.github.io/registry/<path>/<file>`. The index is rebuilt on every push to `main`. The [provider integration spec](https://github.com/OpenCult/opencult/blob/main/spec/providers.md) explains how to read it safely, and [opencult.schema.json](https://github.com/OpenCult/opencult/blob/main/spec/opencult.schema.json) describes `opencult.toml`.

## Layout

```
listings/
  umami/
    opencult.toml          what the tool is, its license and data practices, how to get it
    docker-compose.yml     for tools you can run on your own server
scripts/                   importers for Dokploy templates
```

## Add a listing

1. Create `listings/<id>/opencult.toml`. Copy a similar listing to start; the folder name must match `listing.id`. The fields are described in the [manifest format](https://github.com/OpenCult/opencult/blob/main/docs/03-template-spec.md).
2. Check it with the CLI:
   ```sh
   opencult validate listings/<id>
   opencult deploy listings/<id> --dry-run    # for tools with a docker-compose.yml
   ```
3. Open a pull request. The pull request template lists the review checks below.

To import a template from [Dokploy/templates](https://github.com/Dokploy/templates), run `scripts/import-dokploy.sh <blueprint-id>`. `node scripts/import-dokploy-all.mjs` imports all of them again; `scripts/dokploy-overrides.json` holds exclusions and manual fixes, and `scripts/dokploy-skipped.md` lists what was skipped and why. The importers need `opencult`, `gh`, `git` and Node.js 18 or later.

## Review

A listing may only claim what someone has checked, following the [charter](https://github.com/OpenCult/opencult/blob/main/docs/01-charter.md):

- **License:** OSI-approved, and the same as in the project's own repository.
- **Cost:** the tool is fully usable without paying.
- **Data:** `no-data`, `opt-in` or `disclosed`, set only after checking the tool's telemetry settings and what it sends to its developers. Until then the value is `unreviewed`, and opencult.org shows that.

Imported listings start as `unreviewed`, because an import copies how to deploy a tool, not a review of it.

## License

[MIT](LICENSE). Listings imported from Dokploy include files from [Dokploy/templates](https://github.com/Dokploy/templates), also under the MIT license; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
