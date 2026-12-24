# Agent working agreements — LeaseMate assets

Cross-agent instructions for work in `leasemate-assets`.

## Scope

This repo owns **LeaseMate product mark binaries** (SVG masters + generated
favicons / rasters / OG). It is not the Singleton SD company assets package
(`@singleton-sd/assets`). LeaseMate is a Singleton overlay: gold/yellow, black,
white and grays only — no product accent colour.

## Source of truth

- Edit masters under `src/` only.
- Do not hand-edit `dist/`.
- Keep root `svg/` in sync with `src/` via `npm run sync:legacy-svg` (jsDelivr /
  named-file compatibility until consumers move to Pages CDN). Lockup `<text>`
  is converted to path outlines using `fonts/`; masters under `src/` keep live
  text.
- Named raster handoff lives in `png/`. Rebuild with `pnpm build` (Plus Jakarta
  Sans from `fonts/`; system fonts are disabled). If a generated PNG does not
  match the approved file, the approved raster in `png/` wins.
- `src/og-image/` Open Graph cards are pending Pato's approval — not approved
  masters. Pages latest catalog lives on `gh-pages`; each GitHub Release also
  publishes an immutable `/releases/<tag>/` snapshot.

## Commits / PRs

- Branch from latest `origin/main` in a dedicated worktree:
  `feat/<issue>-<kebab-title>` (or `fix/` / `docs/`).
- Prefer conventional commits with the GitHub issue: `feat: #1 …`.
- Open the PR as a draft and mark it ready once CI is green on the latest
  head and the pre-push review is done. Merging follows the handbook
  `rules/agent-pr-workflow.md` ("Your own PR", "Merge your own PR" and "Leave
  the merge to Pato"); this is a summary, and the rule wins (Pato, 24 Dec
  2026, on #6). The agent that opened the PR merges it with a merge commit
  once CI is green on the latest head, the review rounds are done (2 clean in
  a row, or 5 with no serious finding open), every thread is answered and
  resolved, and no human has requested changes or left an unanswered comment.
  When it needs Pato's OK under the handbook's AGENTS.md rule 3 or 4 and he
  has not given it (for example DNS, Azure, a security, cost or irreversible
  change, or a revert that rolls back a live release; a deploy on merge alone
  does not count), the brief says he merges it, the agent did not open it
  (see "Your own PR"), or GitHub refuses the merge: mark it ready and leave it
  for Pato with a `Left for Pato to merge: <reason>.` comment. A serious
  finding still open after the last allowed push or after round 5 blocks the
  merge: say so on the PR and open a `needs-pato` issue.

## Build / verify

```sh
pnpm install
pnpm validate
pnpm test
pnpm build
```

CI must leave `src/` and `svg/` unchanged (`git diff` clean after build).
Releases (`.github/workflows/release.yml`) follow the shared Singleton
asset-repo flow (singleton-sd/.github#112): `release-version.yml` versions
from conventional commits and pushes the release commit and tag with the
singleton-release App (key from Key Vault over OIDC, no repo secret), then
`assets-publish.yml` publishes npm (Trusted Publishing; do not add
`NPM_TOKEN`), the gh-pages catalog and the `/releases/<version>/` snapshot.
Do not add a release tool (release-it, a semantic-release config) and do not
rename `release.yml`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Related

- [BRAND.md](BRAND.md)
- [docs/logo-asset-workflow.md](docs/logo-asset-workflow.md)
- Company blueprint: `singleton-sd/design-system/assets`
