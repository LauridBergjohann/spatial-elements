<img src="../apps/website/static/spatial-elements-logo.svg" alt="Spatial Elements logo" width="64" />

# Changesets

Run `npm run changeset` and select the public packages affected by the change.
Use a patch for fixes, a minor for compatible additions and a major for breaking changes.
Choose the bump separately for Core and SvelteKit. A website-only change needs no changeset.

Run `npm run release:version` once on the release branch before merging.
Review the generated versions, dependency ranges, changelogs and installation examples.
Commit them with the updated lockfile in the same PR.
See the [release guide](../docs/release.md) for compatibility rules and checks.
