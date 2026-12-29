# Independent package and website releases

Core and SvelteKit each have a version, changelog and npm distribution tag. The website, demo and test app are private workspaces. Vercel deploys the [website](hosting.md) independently from `main`.

| Change | Changeset | Result |
| --- | --- | --- |
| Website, guides or showcase only | None | CI and site deployment. No npm release. |
| SvelteKit component using existing Core APIs | SvelteKit | Only the adapter version changes. |
| Compatible Core fix or feature | Core | Only Core changes while the adapter's range accepts it. |
| New component relying on a new Core API | Both | Choose each bump separately. Check the new minimum Core version. |
| Breaking Core API | Core major and a reviewed adapter change | Changesets updates an incompatible range and schedules at least a patch for the dependent adapter. Review the adapter API and choose a larger bump when needed. |

The SvelteKit package depends on a caret range of Core. A compatible Core update can therefore ship independently. The three private apps pin the exact version of each workspace. The isolated consumer test checks that the app and adapter resolve the same Core installation. Consumers with an existing lockfile need to update the resolved Core version to receive a Core-only fix.

## Prepare a package release

1. Run `npm run changeset` for changes to a public package, including its npm README. Select the affected packages and write a user-facing note. For a website-only PR, skip version preparation entirely.
2. On the release branch run `npm run release:version` once for all pending notes. Review the resulting package versions, changelogs, Core range, private app pins, installation examples, starter archive, prerelease state and lockfile. When both packages ship, check that the adapter's minimum Core version provides its new imports.
3. Run the checks below. Commit the generated changes in the same PR as the implementation. Check the Vercel preview before merging.

```sh
npm run verify
npm run build:apps
npm run check:docs
npm run check:tutorial -- --candidate
npm run test:apps
```

`npm run check:release` rejects unconsumed notes in a release candidate. `npm run test:release` exercises independent, joint and incompatible version changes in temporary workspaces.

## Publication

A push to `main` touching a public package manifest triggers `release.yml`. A website-only change skips the npm workflow. CI still runs for every PR and push. The release job verifies the workspace, builds and tests the candidates, then publishes missing versions with provenance in dependency order. It checks each package against its own version and tag. A manual run on `main` can retry a partial release. Already published versions are skipped.

Registry visibility is checked every 15 seconds for up to 15 minutes. If only `verify:published` fails, check the exact versions on npm and rerun the Release job once available. The final consumer check uses registry packages and the starter's public installation command. The workflow leaves Git tags and GitHub releases to maintainers.

Stable versions publish to `latest`. Historical beta promotions in `release-channels.json` only apply to the listed versions. Use Changesets pre mode for another prerelease series.

Configure a trusted publisher for each package with owner `LauridBergjohann`, repository `spatial-elements`, workflow `release.yml`, environment `npm` and direct npm publication. Set the GitHub variable `NPM_TRUSTED_PUBLISHING_ENABLED=true` after setup. Environment reviewers may need to approve the job.

## Documentation and features

Before a release, review the diff from the last published revision. Include these checks in the PR or release report.

For changes to navigation or motion, use the [transition guidelines](spatial-surfaces.md#transition-guidelines) and record forward, return and fallback checks in the PR.

1. For each changed public component, prop, default or interaction, locate the relevant guide, showcase and feature in `apps/website/src/lib/features/catalog.ts`. Check the example at phone and desktop sizes and with WebGPU disabled. Give one reason for leaving a related page unchanged.
2. Run `npm run docs:types` after API changes. Keep one name for a heading and its menu entry. Run `node scripts/tutorial.mjs --write` after editing the starter. Check the text and all four downloads against the sample. A change to this example needs a fresh install and a visit to both routes.
3. Compare visible behaviour with the clip, poster, comparison, feature overview and home trailer. Check the action, label, order and chapter timing. Replace affected media using [the recording guide](../tooling/features/README.md). For workstation changes regenerate the [print guide and previews](../tooling/asset-pipeline/README.md#ergonomic-workstation-item-a1002006243).
4. Run the release preparation checks above. Record the pages, tests and media actually reviewed and any gaps. Fix failures before publishing. Automation checks links, types, assets, examples and playback. A person still needs to judge whether each clip and explanation match the current interaction.

`npm run check:tutorial -- --candidate` uses the pair just packed by `npm run verify`. The unflagged command exercises the published installation instructions in a temporary directory. Both start with the Svelte CLI and check the production responses for both pages and all four assets.
