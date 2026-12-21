# Local Page Sections preview

These archives contain the Page Sections 0.10.0 workspace with the unreleased
`VideoChaptersSection` changes. They keep the feature overview buildable on a
clean checkout while the two repositories ship independently. The root dev
dependencies resolve all workspaces to the same copy of each package so that
Svelte context keys are shared. Public package manifests still use the registry.

To refresh the preview, build the neighbouring Page Sections checkout first.
Run the following from the Spatial Elements repository root.

```sh
npm run build --prefix ../page-sections
npm pack ../page-sections/packages/core ../page-sections/packages/svelte --ignore-scripts --pack-destination tooling/page-sections
npm install --save-dev ./tooling/page-sections/page-sections-core-0.10.0.tgz ./tooling/page-sections/page-sections-svelte-0.10.0.tgz
npm ls @page-sections/core @page-sections/svelte
```

Once both packages ship, update workspace dependencies together, remove the
two root file dependencies and this preview directory, then refresh the lockfile.
