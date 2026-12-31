# BlockSuite, maintained for Cloaked Workspace

[BlockSuite](https://github.com/toeverything/blocksuite) is a toolkit for
building block-based document and whiteboard editors in the browser. This is the
version that [Cloaked Workspace](https://github.com/Cloaked-Workspace) builds
its editor on. It is not affiliated with or endorsed by ToEverything, the
company behind BlockSuite and AFFiNE.

We maintain it for our own use and keep it public so that others can read, reuse
and build on it. **There is no support, no release schedule and no promise of
stability between versions.**

## Why this fork exists

The last `@blocksuite/store` release on npm is 0.22.4, from July 2025. Newer
BlockSuite code lives inside the
[AFFiNE](https://github.com/toeverything/AFFiNE) repository. This repository
takes the `blocksuite/` directory from AFFiNE `v0.27.4`, applies a small set of
patches, and builds it as standalone packages.

## What differs from AFFiNE's version

| Version | Change |
|---|---|
| `0.27.0-cw.1` | First version: bounded regular expressions, React no longer required, a single drag-and-drop core, and AFFiNE's later priority-queue fix |
| `0.27.0-cw.2` | Moves from zod 3 to zod 4 |
| `0.27.0-cw.3` | Embed cards open only `http(s)` links |
| `0.27.0-cw.4`, `cw.5` | Faster editing in long documents |
| `0.27.0-cw.6` | Shows that an image is being uploaded |
| `0.27.0-cw.7` | The whiteboard and its mind map and template menus work with touch and Apple Pencil on iPad; documents of hundreds of pages open fast and take less memory |
| `0.27.0-cw.8` | Images are fetched near the screen and released far from it, with their height kept, when the blob source has a `url` |

Every patch is described, with its reason, in
[`provenance/FORK_PATCHES.md`](provenance/FORK_PATCHES.md).

## Using it

The packages are **not published to npm**. You build them yourself, which gives
you 70 tarballs named `@cloaked-workspace/blocksuite-*`. You need Node.js
22.23.1.

```sh
corepack enable
yarn install --immutable
BLOCKSUITE_ARTIFACT_DIR=/absolute/path/outside/repository yarn build:packages
```

The packages need a bundler, and they include neither CSS nor a finished editor
shell. [`scripts/consumer-app/`](scripts/consumer-app) is a small working
example. [BUILDING.md](BUILDING.md) covers requirements, tests and verification.

To try the editor on an iPad on your local network, run `yarn test:ipad` and
follow the [iPad test guide](scripts/ipad-lab/README.md).

## Branches

- `main`: the current version, based on AFFiNE `v0.27.4`.
- `maint/0.22`: the original standalone BlockSuite 0.22.4, preserved unchanged.

## Provenance

The imported source keeps its original `@blocksuite/*` names; only the built
packages are renamed. The exact source commit and checksums are in
[`provenance/AFFINE_BLOCKSUITE.json`](provenance/AFFINE_BLOCKSUITE.json), the
name mapping is in
[`provenance/PACKAGE_NAME_MAPPING.json`](provenance/PACKAGE_NAME_MAPPING.json),
and build evidence is in
[PUBLICATION_READINESS.md](PUBLICATION_READINESS.md).

## License

- **The 70 built packages, including our patches: MIT**, as in AFFiNE. The
  notices are in [`LICENSES/`](LICENSES), and every built package includes the
  MIT notice.
- **The rest of the repository: MPL-2.0**, see [LICENSE](LICENSE). This includes
  the two documentation packages in `blocksuite/docs` and
  `blocksuite/docs-site`.

The `maint/0.22` branch keeps the license files and declarations it came with.
