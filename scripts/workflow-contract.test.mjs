// Contract for the release callers (singleton-sd/.github#112, docs/assets.md).
// The release logic lives in the shared workflows; this repo only calls them.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WF = join(ROOT, ".github/workflows");
const read = (name) => readFileSync(join(WF, name), "utf8");
const SHARED = "singleton-sd/.github/.github/workflows/";
// The caller's concurrency block from singleton-sd/.github docs/assets.md.
const CONCURRENCY = `concurrency:
  group: >-
    \${{ github.event_name == 'milestone'
    && !(startsWith(github.event.milestone.title, ' ')
    || startsWith(github.event.milestone.title, 'v0') || startsWith(github.event.milestone.title, 'v1')
    || startsWith(github.event.milestone.title, 'v2') || startsWith(github.event.milestone.title, 'v3')
    || startsWith(github.event.milestone.title, 'v4') || startsWith(github.event.milestone.title, 'v5')
    || startsWith(github.event.milestone.title, 'v6') || startsWith(github.event.milestone.title, 'v7')
    || startsWith(github.event.milestone.title, 'v8') || startsWith(github.event.milestone.title, 'v9'))
    && format('release-noop-{0}', github.run_id)
    || format('release-version-{0}', github.ref) }}
  cancel-in-progress: false
`;

test("release.yml keeps its name: it is the npm Trusted Publisher", () => {
  assert.ok(existsSync(join(WF, "release.yml")));
});

/** release.yml split into its jobs: name -> lines (trimmed) under `jobs:`. */
function releaseJobs(wf) {
  const jobs = {};
  let name = "";
  for (const line of wf.slice(wf.indexOf("\njobs:\n") + 7).split("\n")) {
    const m = /^ {2}([a-z][a-z0-9_-]*):$/.exec(line);
    if (m) jobs[(name = m[1])] = [];
    else if (name) jobs[name].push(line.trim());
  }
  return jobs;
}

/** True when a job names dry_run in any YAML form (plain or quoted key, flow mapping). */
const mentionsDryRun = (lines) => /dry_run/.test(lines.join("\n"));

test("release.yml builds the merged commit, releases only it, then publishes the tag", () => {
  const wf = read("release.yml");
  assert.match(wf, /^permissions: \{\}$/m);
  const jobs = releaseJobs(wf);
  assert.deepEqual(Object.keys(jobs), ["build", "release", "publish"]);
  // build: the assets-publish build with no token (singleton-sd/.github#196).
  assert.ok(jobs.build.includes(`uses: ${SHARED}assets-build.yml@v1`));
  assert.deepEqual(jobs.build.filter((l) => l.startsWith("id-token")), [], "build needs no id-token");
  // release: only after a green build, and only the commit it built. No if:
  // (always(), !cancelled()) that could let it run after a failed build.
  assert.ok(jobs.release.includes("needs: build"));
  assert.ok(jobs.release.includes(`uses: ${SHARED}release-version.yml@v1`));
  assert.ok(jobs.release.includes("source_sha: ${{ needs.build.outputs.source_sha }}"));
  assert.ok(!mentionsDryRun(jobs.release), "no dry_run on release");
  assert.ok(!jobs.release.some((l) => l.startsWith("if:")));
  // publish: the real run on the release tag.
  assert.ok(jobs.publish.includes("needs: release"));
  assert.ok(jobs.publish.includes(`uses: ${SHARED}assets-publish.yml@v1`));
  assert.ok(jobs.publish.includes("if: needs.release.outputs.released == 'true'"));
  assert.ok(jobs.publish.includes("tag: ${{ needs.release.outputs.tag }}"));
  assert.ok(!mentionsDryRun(jobs.publish), "no dry_run on publish");
  // One release at a time, on the workflow: a job-level group would let a
  // later build cancel the tip's waiting release.
  // A closed planning milestone gets a group of its own, so it can't replace
  // a waiting push run (singleton-sd/.github#219): the docs/assets.md block as is.
  assert.ok(wf.includes(CONCURRENCY), "concurrency is the caller block from docs/assets.md");
  for (const [job, lines] of Object.entries(jobs)) {
    assert.ok(!lines.some((l) => l.startsWith("concurrency")), `no job-level concurrency on ${job}`);
  }
});

test("the dry_run check catches the plain, quoted-key and flow-mapping forms", () => {
  const wf = read("release.yml");
  for (const [job, key] of [["release", "release_type"], ["publish", "tag"]]) {
    assert.ok(!mentionsDryRun(releaseJobs(wf)[job]), `${job} starts clean`);
    for (const form of ["dry_run: true", '"dry_run": true', "'dry_run': true"]) {
      const mutated = wf.replace(new RegExp(`^( +)${key}: `, "m"), `$1${form}\n$1${key}: `);
      assert.notEqual(mutated, wf);
      assert.ok(mentionsDryRun(releaseJobs(mutated)[job]), `${job}: ${form}`);
    }
    const flow = wf.replace(new RegExp(`^( +)with:\n +${key}: (.*)$`, "m"), `$1with: { ${key}: $2, dry_run: true }`);
    assert.notEqual(flow, wf);
    assert.ok(mentionsDryRun(releaseJobs(flow)[job]), `${job}: flow mapping`);
  }
});

test("no workflow uses an environment, a release secret or an npm token", () => {
  for (const name of readdirSync(WF)) {
    const wf = read(name);
    assert.doesNotMatch(wf, /^\s*environment:/m, name);
    assert.doesNotMatch(wf, /RELEASE_APP_PRIVATE_KEY|NPM_TOKEN|NODE_AUTH_TOKEN/, name);
    assert.doesNotMatch(wf, /secrets: inherit/, name);
  }
});

test("only the shared workflows publish: no local Pages or snapshot workflow", () => {
  assert.deepEqual(readdirSync(WF).sort(), ["commitlint.yml", "release.yml", "validate.yml"]);
});

test("pull requests run the publish dry run", () => {
  const wf = read("validate.yml");
  assert.match(wf, /uses: singleton-sd\/\.github\/\.github\/workflows\/assets-publish\.yml@v1\n\s+with:\n\s+dry_run: true/);
});

// The title check reads the title from the event, so a retitle needs a run of
// its own; "edited" also fires on body edits, so commitlint stays out of the
// build workflow (singleton-sd/.github#254).
test("commitlint has its own workflow that re-runs when a PR is edited", () => {
  const wf = read("commitlint.yml");
  assert.match(wf, /^on:\n  pull_request:\n    types: \[opened, synchronize, reopened, edited\]\n/m);
  assert.match(wf, /^permissions: \{\}$/m);
  assert.match(wf, /^  commitlint:\n    permissions:\n      contents: read\n/m);
  assert.match(wf, new RegExp(`uses: ${SHARED}commitlint\\.yml@v1$`, "m"));
  assert.doesNotMatch(read("validate.yml"), /commitlint/);
});

test("no local release tool is configured", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const name of ["release-it", "semantic-release"]) {
    assert.equal(deps[name], undefined, name);
  }
  assert.equal(pkg.scripts.release, undefined);
  assert.ok(!existsSync(join(ROOT, ".release-it.js")));
});
