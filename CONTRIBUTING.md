# Contributing

## Conventional Commits

Use [Conventional Commits](https://www.conventionalcommits.org/) for commit
messages and PR titles; the type picks the release (`fix`/`perf` → patch,
`feat` → minor, other types → no release). A husky `commit-msg` hook runs
commitlint locally (installed by `pnpm install`), and the `commitlint` PR
check lints every commit a pull request adds with the shared Singleton rules.
A breaking change (`feat!:` or a `BREAKING CHANGE:` footer) fails the release
unless a milestone or a manual run asks for the major.

Do not bump `package.json` or edit `CHANGELOG.md` in a feature PR for the sake
of releasing. The release workflow does that on merge to `main`.

## Releases

This repo follows the Singleton asset-repo standard
(singleton-sd/.github `docs/assets.md`, singleton-sd/.github#112).
`.github/workflows/release.yml` runs on every merge to `main`:

1. `build`: `assets-publish.yml` as a dry run builds and tests the merged
   commit (`pnpm install --frozen-lockfile`, `validate`, `test`, `build`,
   pack, verify). If it fails, nothing is tagged (singleton-sd/.github#196).
2. `release-version.yml` (shared, semantic-release) picks the version from
   the commit types and pushes `chore(release): vX.Y.Z` with the skip-ci
   marker (`package.json` and `CHANGELOG.md`), the `vX.Y.Z` tag and the GitHub
   Release with the singleton-release App. The App key comes from Key Vault
   over main-only OIDC; there is no repo secret. Closing a milestone titled
   `vX.Y.Z ...` cuts exactly that version; `workflow_dispatch` can force
   `patch`, `minor` or `major`. It releases only the commit `build` built:
   when `main` moved on meanwhile, a push run releases nothing and the run
   for the newer commit releases it (a commit with the skip-ci marker starts
   no run, so it waits for the next merge or a manual run); a milestone or
   manual run fails, so re-close the milestone or start a new manual run.
   Every Release run, re-runs included, joins one queue per branch that
   keeps only the newest waiting run: re-run only when no Release run is
   waiting, and check that the re-run attempt completed.
3. When it released, `assets-publish.yml` (shared) builds that tag once
   (`pnpm install --frozen-lockfile`, `validate`, `test`, `build`), then:
   - publishes `@singleton-sd/leasemate-assets` to npm with Trusted
     Publishing (no `NPM_TOKEN`);
   - replaces the `gh-pages` root with the new catalog and adds the
     immutable `/releases/<version>/` snapshot (an existing snapshot with
     other contents fails the run; it is never overwritten);
   - attaches `leasemate-assets-<version>.tar.gz` and its `.sha256` to the
     GitHub Release.

Never write the skip-ci marker (the words `skip ci` in square brackets, or
GitHub's other forms such as `ci skip`, `no ci`, `skip actions` or
`actions skip` in square brackets, or a `skip-checks: true` trailer) anywhere
in a commit message, pull request title or description, or merge commit
message, not even in prose or a quoted note: GitHub then starts no push or
pull request workflow for that commit, and a pull request whose head commit
has it gets no push or pull request workflow runs, so none of this repo's
checks. A merge commit takes its message from the pull
request title (and can take the description), and a squash commit also lists
the branch commits, so check the message before merging. Call it "the skip-ci
marker" instead. Only the release commit above carries it.

A merge that releases nothing (`docs:`, `chore:`, `ci:` only) publishes
nothing, so the Pages root is always the latest release. A failed publish job
is safe to re-run: npm, the snapshot and the release assets are each a no-op
when they already hold the same contents. Use **Re-run failed jobs** on that
Release run, never **Re-run all jobs** (the `release` job would plan again
and skip or repeat the publish). Re-run within the build artifact's retention
(at most 7 days) and only when no newer release is published, running or
queued: the `pages` job replaces the site root with the version it holds
(singleton-sd/.github#188). Otherwise cut a new release with `workflow_dispatch`:
`release_type: auto` when `main` has `feat`/`fix` commits since the failed tag,
`patch` only when it has none. Never move or delete a released tag. Pull
requests run the same build as a dry run (`assets-dry-run`).

Tags up to `0.2.1` are unprefixed (release-it); from the next release they are
`vX.Y.Z`, continuing from the highest old tag. Snapshot paths stay
`/releases/<version>/`.

Keep the file name `.github/workflows/release.yml`: it is the npm Trusted
Publisher.
