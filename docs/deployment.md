# Deployment — LeaseMate assets CDN

Public catalog: <https://assets.leasemate.poc.singletonsd.com>

Each release publishes `dist/` to the `gh-pages` branch through the shared
`assets-publish.yml` (called by `.github/workflows/release.yml`; see
[CONTRIBUTING.md](../CONTRIBUTING.md#releases)). The site root is the latest
release and each release adds an immutable snapshot at `/releases/<version>/`.
Merges that release nothing do not touch Pages. Omit `/dist` from URLs.

```text
https://assets.leasemate.poc.singletonsd.com/png/leasemate-icon-dark-512.png
https://assets.leasemate.poc.singletonsd.com/releases/0.1.0/png/leasemate-icon-dark-512.png
```

An existing `releases/<version>/` is never overwritten: an identical rebuild
is a no-op and different contents fail the run. The release also attaches
`leasemate-assets-<version>.tar.gz` and its `.sha256` to the GitHub Release.
Snapshots up to `0.2.1` also carry `manifest.json` as a release asset; later
releases ship it inside the archive and the snapshot.

## One-time GitHub Pages configuration

Configured on the repository:

| Setting | Value |
| --- | --- |
| Build and deployment | **Deploy from a branch** |
| Branch | `gh-pages` / `/` (root) |
| Custom domain | `assets.leasemate.poc.singletonsd.com` |
| Enforce HTTPS | enabled (after certificate approved) |

Do **not** use “GitHub Actions” as the Pages source. The release pushes the
built catalog to `gh-pages` so `/releases/<version>/` can sit beside the
latest root.

`config/product.json` → `publicUrl` must match the custom domain. The build
writes a `CNAME` file into `dist/`, which becomes the `gh-pages` root
`CNAME`.

## AWS Route 53 record

In the public `singletonsd.com` hosted zone (`Z2PHDBJIVYBXRT`), create:

| Name | Type | Value | TTL |
| --- | --- | --- | --- |
| `assets.leasemate.poc.singletonsd.com` | `CNAME` | `singleton-sd.github.io` | `300` |

Same pattern as InkAds (`assets.inkads.poc.singletonsd.com`).

## Verification

```sh
# DNS
python3 -c "import json,urllib.request; print(json.load(urllib.request.urlopen('https://dns.google/resolve?name=assets.leasemate.poc.singletonsd.com&type=CNAME')))"

curl --fail --head https://assets.leasemate.poc.singletonsd.com/
curl --fail --head https://assets.leasemate.poc.singletonsd.com/releases/0.1.0/manifest.json
```

Expected DNS: `singleton-sd.github.io.`. HTTPS should succeed with a cert for
`assets.leasemate.poc.singletonsd.com` once the first `gh-pages` deploy
completes.
