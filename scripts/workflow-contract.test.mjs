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

test("release.yml keeps its name: it is the npm Trusted Publisher", () => {
  assert.ok(existsSync(join(WF, "release.yml")));
});

test("release.yml calls release-version then assets-publish on the release tag", () => {
  const wf = read("release.yml");
  assert.match(wf, /^permissions: \{\}$/m);
  assert.match(wf, new RegExp(`uses: ${SHARED}release-version\\.yml@v1$`, "m"));
  assert.match(wf, new RegExp(`uses: ${SHARED}assets-publish\\.yml@v1$`, "m"));
  assert.match(wf, /if: needs\.release\.outputs\.released == 'true'/);
  assert.match(wf, /tag: \$\{\{ needs\.release\.outputs\.tag \}\}/);
  assert.doesNotMatch(wf, /dry_run/);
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
  assert.deepEqual(readdirSync(WF).sort(), ["release.yml", "validate.yml"]);
});

test("pull requests run commitlint and the publish dry run", () => {
  const wf = read("validate.yml");
  assert.match(wf, new RegExp(`uses: ${SHARED}commitlint\\.yml@v1$`, "m"));
  assert.match(wf, /uses: singleton-sd\/\.github\/\.github\/workflows\/assets-publish\.yml@v1\n\s+with:\n\s+dry_run: true/);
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
