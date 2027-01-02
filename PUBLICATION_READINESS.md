# Publication-readiness review

Date: 2026-07-29
Updated: 2026-10-01, re-imported from AFFiNE `v0.27.4`.

Status: **local package proof passed; publication remains disabled.**

## Owner decisions

- Permanent public npm scope: `@cloaked-workspace`.
- Every owned distribution package has a `blocksuite-` prefix; for example,
  `@blocksuite/store` becomes `@cloaked-workspace/blocksuite-store`.
- Imported AFFiNE source retains original `@blocksuite/*` names and imports.
- Distribution-only staged outputs are renamed.
- Initial version: `0.27.0-cw.1`.
- Public npm is the primary future channel.
- Future publishing must use npm Trusted Publishing/OIDC and provenance.
- GitHub Release tarballs, checksums, SBOM and attestations are a possible
  secondary archival channel.
- No publication or release automation is authorized.

## npm organization verification

`npm org ls cloaked-workspace --json` completed successfully on 2026-07-29.
The superseded `cw-blocksuite` check returned `E404 Scope not found`.

The owner confirmed that npm user `releez` owns the organization and has 2FA
enabled. No package, publishing token or automation account has been created.

This confirms the selected organization exists; it does not authorize a
publication or prove that every future publisher/trusted workflow has been
configured.

## Review branch structure

1. deletion-only removal of the legacy 0.22 implementation;
2. exact AFFiNE subtree import;
3. provenance and licenses outside the imported tree;
4. standalone Node/Yarn/TypeScript workspace;
5. staged `@cloaked-workspace/*@0.27.0-cw.1` distribution transform;
6. documentation, CI test proof and this evidence record;
7. fork patches applied on top of the imported tree.

The exact import commit has `blocksuite` tree SHA
`044535822a52dc3134ef70d994901828db35c1ac`, matching AFFiNE tag `v0.27.4`,
commit `b4c8548c09da21b2898443559a5b846f0ccf5dd8`. It replaced the first import,
`00576e1e7842fb63095cdc5d7a236321957b550c` (tree `d0e6e70b…`), which `v0.27.4`
descends from by 49 commits.

The imported tree is no longer what gets built. A hundred and sixty-six files carry fork patches,
recorded in `provenance/FORK_PATCHES.md`, producing built tree
`e80c2db3dfeb5fa51b881ecba794c64a50fb4dcc`. Three bound the polynomial regular
expressions CodeQL reported; four align the console whitelists that made the
imported vitest configurations fail on CI; two remove the React icon re-export
that made `react` a hard requirement for every consumer; one pins the
drag-and-drop plugins so a consumer resolves a single drag-and-drop core; three
backport AFFiNE's priority-queue fix, which landed after `v0.27.4` was tagged;
thirty-nine move the packages from zod 3 to zod 4.6 and pin the results that
move could have changed (one, `framework/std/package.json`, also carries the
drag-and-drop pin); six make four embed cards open only http(s) links (one,
`affine/shared/src/utils/url.ts`, also carries a regular-expression bound);
six keep editing responsive in long documents; fourteen show that an image is
being uploaded; one clears browser storage between the integration tests; twelve
make the whiteboard and its toolbar menus usable with touch and Apple Pencil on
iPad Safari, two of them new unit tests; fifty-seven make documents of hundreds
of pages usable, fifty-three of them for the first time; six fetch images near the
screen and release them far from it, three of them for the first time; fifteen open the
slash menu from a button and let its texts be translated, all for the first time; six
package manifests move minimatch, KaTeX and vanilla-extract, two of them for the first time; four make
whiteboards with many blocks faster and export what an editor of slides needs, all
for the first time. The first four were carried onto
`v0.27.4` without conflict, and the iPad patches were merged onto it without
conflict.

Mechanical review is therefore two steps rather than one: verify `04453582…`
against upstream, then review those twenty-five commits. `scripts/build-cw-packages.mjs`
refuses to build any other tree, and `inventory.json` records both SHAs.

## Package transformation proof

### The v0.27.4 import

The import's own digest was
`848f1b6412f093b1f42191f941b3b7a6fd166735c8a7604efea22f33524680af`, with SBOM
SHA-256 `c3e4aabc3e47852022b2aef904475f396d93d306939630f870ee5c9a1b351d06`.

An incremental build and a forced rebuild, with every `dist` and
`tsconfig.tsbuildinfo` removed first, produced byte-identical tarballs and SBOMs
on macOS with Node 22.23.1 and npm 10.9.8, inside the pin. The Linux CI run on
the review branch, also Node 22.23.1 and npm 10.9.8, printed the same digest. So
the pinned environment produces it from clean, on two platforms.

The license notice moved it to
`a6c36a629b1382b498d6d41fa842978aba903cb4d7fee336d1b86bda4cd3aba4`, with SBOM
SHA-256 `5c074661d388bd54b17ea60f2bdcaf83cffd2e2e2ea5046abb79793e79989156`. It
moved because the builder now adds AFFiNE's `LICENSE-MIT` to every package: MIT
requires the notice in every copy, and none of the 70 tarballs carried one. The
move is accounted for exactly rather than asserted. Recomputing the digest from
the new tarballs with `LICENSE` excluded gives `848f1b64…` to the byte, and all
70 `LICENSE` files are byte-identical to `LICENSES/AFFINE-LICENSE-MIT`, so the
notice is the only published change. That build was a forced rebuild on macOS,
Node 22.23.1, inside the pin, and Linux CI on #5 printed the same value.

The priority-queue backport moved it to
`f0164723ab466d7a4ceb377717d3e304a28c7c446c3c819466fefb28eb65c2bb`, with SBOM
SHA-256 `a3b7a18a25bd144b5c5e7b4539d9f217ae222507b2902b0f685e5468fddc88f8`. It
moved for the priority-queue backport. Compared with the `a6c36a62…` artifacts,
exactly one tarball changed, `blocksuite-affine-block-surface`, and in it exactly
three files: `src/utils/priority-queue.ts` and its compiled `.js` and `.js.map`.
The restored vitest config and the new tests are not published. That build was a
forced rebuild on macOS, Node 22.23.1, inside the pin; cross-platform agreement
on the new value comes from the next CI run.

The zod 4.6 move moved it to
`936f878ee6c7eccbac444462a265d2aa4eda0ad2535727bea3367e30ec39854b`, with SBOM
SHA-256 `32dfa7b982b60d3ea3eefdddb70f86c845fdea44ef20373bd0073b3e327493e7`, for
`0.27.0-cw.2`: the zod 4.6 move plus the version, which is written into every
package and so changes every tarball. Two consecutive builds on macOS, Node
22.23.1 and npm 10.9.8, inside the pin, produced it identically (2026-10-26),
and Linux CI on #7 printed the same value.

Every transformation count is unchanged from the table below, and the 70 tarballs
total 5.3 MB. The name mapping is unchanged.

The embed-link fix moved it to
`e4043153fa316a90779cd46d96d241d2b3479dfca0161fa2d995c365d9a2566a`, with SBOM
SHA-256 `036e317d8b65a8c99ceb60335665778f6809c4ff22d67c61978cdcb8885be3ed`, for
`0.27.0-cw.3`: the embed-link fix plus the version. Apart from the version in
every `package.json`, exactly two tarballs changed, `blocksuite-affine-block-embed`
and `blocksuite-affine-shared`, and in them exactly the four embed-card sources
and `src/utils/url.ts` with their compiled `.js`, `.js.map` and `.d.ts.map`
(and `url.d.ts`, which gains the new export). The URL unit spec is not
published. An incremental build and a forced rebuild, with every `dist`
removed first, on macOS, Node 22.23.1 and npm 10.9.8, inside the pin, produced
byte-identical tarballs and SBOMs (2026-12-15), and Linux CI on #9 printed the
same value. One transformation count moved: compiled JavaScript
specifiers, 3,714 to 3,718, for the four new `affine-shared/utils` imports.

The long-document patch moved it to
`6b655c901e135224cd8013c902a64065ca965d85055c7164b83054ac77ba6644` for
`0.27.0-cw.4`: the long-document patch plus the version. Apart from the version
in every `package.json`, exactly two tarballs changed,
`blocksuite-affine-block-paragraph` and `blocksuite-store`, and in them only
`paragraph-block.ts` and `crud.ts` with their compiled output. It was built on
Linux, Node 22.24.0 (2026-12-29); the same environment reproduced the
`e4043153…` digest of `0.27.0-cw.3` first. A build on macOS or on the exact
`.nvmrc` version has not been made.

On #8, before the embed-link fix reached it, the iPad patches moved the
`0.27.0-cw.2` digest twice. Merging the touch and render patches gave
`1e03366809da39a5b8e1757e0ae10625279402171e0e853c5d3ee2bdba4f39df` (SBOM SHA-256
`02a3903e8fb1c2e71119c02feccf0ec1f8627b5ef3dc21dd4f658b73481b19b0`), built from
clean in a fresh worktree on macOS with Node 22.23.1 and npm 10.9.8, inside the
pin, and Linux CI on #8 printed the same value. The touch fix for the mind map
and template menus then gave
`6faa1eab96c9c3d06937423eaac671b808d3100db6a4a3e2357a13b313cb7392` (SBOM SHA-256
`2a3d844f3d80b319dc99518d837a5a79bc3cc5e714221286fff3aa141e9eee21`), changing
exactly the three tarballs it touches: `blocksuite-affine-gfx-mindmap`,
`blocksuite-affine-gfx-template` and
`blocksuite-affine-widget-edgeless-toolbar`. Neither value is current: both
predate `0.27.0-cw.3`.

With the iPad patches merged onto the embed-link fix, #8 then gave
`32ae4c64bdedc90bed54a1124f1a21129140376e4a032eb1473e200c2c097e9f`, with SBOM
SHA-256 `67ed841d3b07a415bac668fcf0f9a2f00bb69b8e138f9b99cb4235a71da825e7`, for
`0.27.0-cw.3` with the iPad patches merged onto the embed-link fix (#8). That
build was incremental, on macOS with Node 22.23.1 and npm 10.9.8, inside the
pin, and Linux CI on #8 printed the same value. One transformation count moved
again: compiled JavaScript specifiers, 3,718 to 3,720, because the mind map menu
and the template panel now import `Bound` as a value rather than only as a type.

Merged onto the long-document patch, #8 gave
`93ec5932d674ee2f23f7d2ae61c1d167123d7eaf3d94faa553236bea737c7517`, with SBOM
SHA-256 `4783c105e9383c9d898a46288dec6eed6619d6a0df76d5754e2615ee47cf046d`, for
`0.27.0-cw.4`. That build was incremental, on macOS with Node 22.23.1 and npm
10.9.8, inside the pin, and Linux CI on #8 printed the same value. Compiled
JavaScript specifiers stayed at 3,720, the count the iPad patches set.

Without the iPad patches, the caret patch gave
`5249de05eb88b257e93b47b0e128157d8f13b0e3325779122195a5685b00b7ab`, with SBOM
SHA-256 `a0de585af5382f56d0ad66b502a63f4f36198c5d06a9fff069431f3c863b929c`, for
`0.27.0-cw.5`: the caret patch plus the version. It comes from a forced rebuild
with every `dist` removed first, on Linux, Node 22.24.0 (2026-12-29). An
incremental build gave another digest, because TypeScript ordered the members of
one inferred union in `std-scope.d.ts` differently. Compare digests from forced
rebuilds only.

With the iPad patches merged onto the caret patch, #8 gave
`12aef5135fe24d87584f6676dfa01a143235d3a09540679011ea47756fdee3dc`, with SBOM
SHA-256 `349da9c24f72b3ef116646981a214d900251685b8e1f1039a29782b82b708fe1`, for
`0.27.0-cw.5`. It came from a forced rebuild on macOS with Node 22.23.1 and npm
10.9.8, inside the pin, and Linux CI on #8 printed the same value.

Without the iPad patches, the image-upload patch gave
`51fc3e21c3606657714d8098cb97328dd7a309478741b437aea247d82bb57e4b`, with SBOM
SHA-256 `1c588f75e33959cfa755c7114be7e957f8b4a39c1be82135ddc87df71d1a34ed`, for
`0.27.0-cw.6`: the image-upload patch plus the version. It comes from a build
with every `dist` removed first, on Linux, Node 22.24.0 (2026-12-30).

The integration-test storage patch did not move it: a forced rebuild with every
`dist` removed first, on macOS, Node 22.23.1 and npm 10.9.8, inside the pin,
gave the same `51fc3e21…` (2026-12-30). The SBOM SHA-256 is now
`64bd48ba2b2ef49caf70fe87128059c9ea9264c47e24963b69bcbc6225aa4e94`, because the
SBOM records the source tree and the Node and npm versions. With the previous
tree, Node 22.24.0 and npm 10.9.9 put back, it hashes to `1c588f75…` again.

With the iPad patches merged onto the image-upload patch, #8 gave
`5c46a14055686312293e04ff06bbd2eae4c76401fdf9ea54f69c857dc73e12f2`, with SBOM
SHA-256 `e7785727ff9a79af915f863b3f90160f5ae4d433c21b1853aa4b18358e2e230d`, for
`0.27.0-cw.6`. It came from a forced rebuild with every `dist` and
`tsconfig.tsbuildinfo` removed first, on macOS with Node 22.23.1 and npm 10.9.8,
inside the pin (2026-12-30), and Linux CI on #8 printed the same value. Compiled
JavaScript specifiers stayed at 3,720.

The digest stayed at `5c46a140…`: merging the integration-test storage
patch into #8 did not move it, as a forced rebuild in the same environment
showed. The SBOM SHA-256 became
`90db77b9f10161ec8bec0a7b3a05426979d64762e891468ca2b6f367a3be22e1`, because the
SBOM records the source tree.

The digest before that was
`e38375116cb5f6b73c9e266d464ea186756721d685df07fb4f11c8e1bdb974cf`, with SBOM
SHA-256 `ff622ccd073eab001ba149d6b5c2c409c46199e8dc46848d541e6d93c4699997`, for
`0.27.0-cw.7`: the five patches for documents of hundreds of pages plus the
version. It comes from a build with every `dist` and `tsconfig.tsbuildinfo`
removed first, on Linux, Node 22.24.0 and npm 10.9.9 (2026-12-31).

The digest before that was
`a58b2eb391d693d1b4e815e9d32002a82892f455dfafab46ab6071949369b3e1`, with SBOM
SHA-256 `75be069d5b467a9c24010b3b033945876fc532f299d112689207277f88893a9e`, for
`0.27.0-cw.8`: the patch for the images of long documents plus the version. It
was built the same way, in the same environment.

The digest before that was
`62e383e540a46d998d05a8c867eee3af609bab11044486f64f02c940d6e0dc3b`, with SBOM
SHA-256 `1bfe69d24308abe57418a3bb641ce559e6c950ba289107a1b06e93433d1a57c3`, for
`0.27.0-cw.9`: the patch for the slash menu plus the version. It was built the
same way, in the same environment (2027-01-01).

The digest before the current one was
`8d7c51bde39bd39b5d805f8d9a658158e13ac98dd5140d2c317cba9dec78701e`, with SBOM
SHA-256 `7771118d8b79038d4535022a8e4c2ae940595c6d035c7fe00d95612be6c647e1`, for
`0.27.0-cw.10`: the patch for the dependencies, metadata without
`devDependencies`, and the version. It was built the same way, in the same
environment (2027-01-01).

The current digest is
`1e6cdaa21664193df3f86b691f52c8b8cd80ac8738329d1a3702569dd87d3218`, with SBOM
SHA-256 `606b2112f131834ee1e093431e3fc61b252b50bf4c8f414d24ee9f21c8963cd7`, for
`0.27.0-cw.11`: the patch for a block's surface plus the version. It was built the
same way, in the same environment (2027-01-02).

Two build inputs moved with the import. `v0.27.4` relies on TypeScript 6's DOM
types for `window.scheduler` and names an `assets` types package, so the
workspace now builds with TypeScript 6.0.2 and carries AFFiNE's
`tools/@types/assets` verbatim. AFFiNE compiles with TypeScript 7's native
`tsc`; 6.0.2 is the JavaScript release aligned with it and keeps the build free
of platform-specific compiler binaries. `js-yaml` moves to 5.x, AFFiNE's
security bump.

### The first import

The rest of this section records the evidence for the first import. Its digests
describe that import's artifacts, not the current ones.

Two independent forced rebuilds using vendored Yarn 4.13.0 produced an identical
published-content digest for all 70 packages, one on Node 22.23.1 with npm
10.9.8 and one on Node 24.15.0 with npm 11.12.1. The builder invokes the npm
bundled with the running Node binary and records its version rather than
resolving an uncontrolled `npm` from `PATH`.

| Transformation | Count |
|---|---:|
| Package names | 70 |
| Internal manifest dependency specifiers | 651 |
| Compiled JavaScript specifiers | 3,716 |
| Declaration specifiers | 4,426 |
| Export entries mapped to `dist` | 439 |
| Vanilla Extract files compiled | 10 |
| Accessor files requiring extra downleveling | 0 |

The checked-in exact name-mapping file SHA-256 was
`203a1a41ea8b4e05336b7eb8b1b3c66f23a725f3fa8087ac4a33281fdb9b7805`.

The aggregate published-content digest was
`4b7a0f7f105c66eb87ae63cee742a6d52b55f1f1acf5f30225209c85eb9b2c24`. Unlike the
value removed from an earlier revision of this record, it is defined and
reproducible: `BUILDING.md` states the formula and the builder prints it.

Introducing that digest immediately falsified this record's determinism claim.
Two builds that reused an incremental `dist` agreed, but a forced rebuild
produced different published content. Comparing the artifacts showed exactly one
cause across the whole 70-package graph: `tsconfig.tsbuildinfo`, TypeScript's
incremental build cache, whose `latestChangedDtsFile` varies with build
scheduling. Every compiled `.js`, `.d.ts` and `.map` was already deterministic.

That file is build state and is now removed before packing. It should never have
been published: dropping it took the 70 tarballs from 9.39 MB to 5.15 MB.

With it gone, the digest was reproduced by three independent builds: macOS on
Node 22.23.1 with npm 10.9.8, macOS on Node 24.15.0 with npm 11.12.1, and the
Linux CI runner. That is the first cross-platform reproducibility evidence this
record carries. The two builds it previously described were both on one machine,
which is why they agreed on output that later proved not to be deterministic.

Those three builds agreed on `653412d2e20ccaf62ec4e262808e2924e6596da12c0dbf08d6a07c97459d8e79`.
The value has moved three times since. Twice because the builder started
correcting a manifest defect: first dropping a `types` field that pointed at a
missing file, then replacing the blanket `sideEffects: false` with the actual
list of effect-bearing files. The third time is the first move caused by a
source change rather than a manifest correction — the fork patch dropping the
React icon re-export, which also adds the export entry that took the mapped
count from 438 to 439.

The current value is reproduced across platforms and across Node major versions:

| Run | Platform | Node | npm | Pin honored |
|---|---|---|---|---|
| Forced rebuild | Linux | 22.22.2 | 10.9.7 | no |
| CI | Linux | 22.23.1 | 10.9.8 | yes |
| Owner rebuild | macOS | 20.18.2 | 11.12.1 | no |

All three agreed to the byte, which is the strongest determinism evidence this
record carries: three Node majors and two platforms produce identical published
content.

Two qualifications belong with it. The macOS run was incremental rather than
forced — TypeScript reused `dist` for every project the patch did not
invalidate — so on its own it is weaker than a forced rebuild. And only the CI
run was inside `engines.node`; the other two were below the pinned 22.23.1 and
nothing objected, because nothing was checking. The builder now asserts the
range and records `nodePinHonored`, so a future off-pin build is a deliberate,
labelled act rather than an unnoticed one. The rows above are labelled
retroactively from their recorded versions.

What this does not establish is that the pinned environment produces the digest.
Only the CI run speaks to that. A forced rebuild on 22.23.1 outside CI is the
cheapest way to close the gap.

That the same macOS checkout produced `506485c9…` before pulling the patch, the
exact value the pre-patch Linux build produced, is a second cross-platform
agreement rather than a coincidence worth ignoring. It also shows the guard
working as intended in the mundane case: the builder verified a stale tree
against a stale pin and built successfully, because both were consistently old.
Nothing detected the staleness except the printed export count and digest.
A reviewer comparing a build against this record should check those two lines
before anything else.

The table above reproduces `4b7a0f7f…`, the first import's last digest. The
license notice was first measured against that import, moving it to
`7040e9c38dd74b04566c17a7f959d89a12cec0166c579b022968aef96c7ce053` with
`LICENSE`-excluded recomputation giving `4b7a0f7f…` exactly. That value was never
merged; the notice landed on the `v0.27.4` import instead, as recorded above.

An earlier claim in this record, that a comparison build resolving npm 11 from
`PATH` produced different gzip bytes, does not reproduce against npm 11.12.1.
It is unverified as written and should not be relied on.

No package in the 70-package graph was unreproducible from the tag;
`@blocksuite/icons` remains externally sourced.

`@blocksuite/icons@^2.2.17` is the sole external dependency remaining in the
original scope. It is consumed from upstream and is not renamed or republished.

## Local verification

Re-run on 2027-01-02 for a block's surface (`0.27.0-cw.11`), in the same
environment as below:

- TypeScript build, Node/happy-dom unit tests and Chromium unit tests: PASS.
- Integration tests in Chromium: 172 of 176, 2 of them new, 2 skipped. The two
  in `snapshot.spec.ts` failed, because the environment does not let them fetch
  their files from `test.affineassets.com`.
- `yarn verify:consumer` and `yarn verify:consumer:app`: PASS.
- Not run: `scripts/verify-cw-app.mjs`, Firefox and WebKit.

Re-run on 2027-01-01 for the dependencies (`0.27.0-cw.10`), in the same
environment as below:

- TypeScript build and Node/happy-dom unit tests: PASS. The Chromium unit tests
  were left to CI.
- Integration tests in Chromium: PASS, 20 files / 172 tests, 2 skipped.
- `yarn verify:consumer` and `yarn verify:consumer:app`: PASS.
- Fourteen formulas rendered with KaTeX 0.16.47 and 0.18.10: the same MathML,
  and the same HTML but for class names.
- Not run: `scripts/verify-cw-app.mjs`, Firefox and WebKit.

Re-run on 2027-01-01 for the slash menu (`0.27.0-cw.9`), in the same environment
as below:

- TypeScript build, Node/happy-dom unit tests and Chromium unit tests: PASS.
- Integration tests in Chromium: 170 of 174, 12 of them new, 2 skipped. The two
  in `snapshot.spec.ts` failed, because the environment does not let them fetch
  their files from `test.affineassets.com`.
- After the last change to `affine/widgets/slash-menu/src/{widget,extensions}.ts`
  the unit tests were not run again. The integration tests were.
- `yarn verify:consumer` and `yarn verify:consumer:app`: PASS.
- In CW's own editor: the button, the search and a menu of the application's
  own, with a mouse and with emulated touch, also in a document of 400
  paragraphs with light blocks.
- Not run: `scripts/verify-cw-app.mjs`, Firefox, WebKit and a real iPhone or
  iPad.

Re-run on 2026-12-31 for the images of long documents (`0.27.0-cw.8`), in the
same environment as below:

- TypeScript build, Node/happy-dom unit tests and Chromium unit tests: PASS.
- Integration tests in Chromium: PASS, 19 files / 160 tests, 2 of them new, 2
  skipped.
- `yarn verify:consumer` and `yarn verify:consumer:app`: PASS.
- In CW's own editor, 65 pages with 40 photos: the height of the page stayed the
  same through jumps, and a print from Chromium and one from WebKitGTK had all
  40.
- Not re-run: `scripts/verify-cw-app.mjs`. Integration tests in Firefox and
  WebKit were not run.

Re-run on 2026-12-31 for documents of hundreds of pages (`0.27.0-cw.7`), Linux,
Node 22.24.0 and Chromium 1243 in place of the build Playwright pins:

- TypeScript build: PASS.
- Node/happy-dom unit tests and Chromium unit tests: PASS, all configurations.
- Integration tests in Chromium: PASS, 19 files / 158 tests, 12 of them new, 2
  skipped.
- `yarn verify:consumer` and `yarn verify:consumer:app`: PASS.
- In CW's own editor, with the same documents and steps as before the patches:
  the document after copy, format, indentation, typing over, delete, undo and
  redo across hundreds of blocks was the same, and so was the height of the
  page.
- Not re-run: `scripts/verify-cw-app.mjs`. Integration tests in Firefox and
  WebKit were not run.

Re-run on 2026-12-30 for the integration-test storage patch (still
`0.27.0-cw.6`), macOS, Node 22.23.1:

- TypeScript build, and a type check of `integration-test`: PASS.
- Integration tests in Chromium: PASS, 18 files / 146 tests, 2 skipped, in three
  consecutive runs from an empty vitest cache. The second and third run used the
  two file orders in which `shape-dom.spec.ts` failed before the patch.
- `snapshot 2 importing` timed out once, in a separate run with three suites in
  parallel. It downloads its input from `test.affineassets.com` within a
  15-second limit, and took 13 seconds in another of those runs.
- Not re-run: the unit tests, `yarn verify:consumer`,
  `yarn verify:consumer:app` and `scripts/verify-cw-app.mjs`; the patch changes
  no file they use, and the tarballs are identical. Firefox and WebKit were not
  tested.

Re-run on 2026-12-30 for the image-upload patch (`0.27.0-cw.6`), Linux, Node
22.24.0 and Chromium 1243 in place of the build Playwright pins:

- TypeScript build: PASS.
- Node/happy-dom unit tests: PASS, 56 files / 586 tests.
- Chromium unit tests: PASS, 14 files / 124 tests.
- Integration tests in Chromium: 144 passed, 14 of them new, 2 skipped, 2
  failed. The failures are the same two in `snapshot.spec.ts`, which load images
  from a host this environment blocks.
- `yarn verify:consumer` and `yarn verify:consumer:app`: PASS.
- Not re-run: `scripts/verify-cw-app.mjs`. Firefox and WebKit were not tested.

Re-run on 2026-12-29 for the caret patch (`0.27.0-cw.5`), in the same
environment as the run below:

- TypeScript build: PASS.
- Node/happy-dom unit tests: PASS, 56 files / 586 tests.
- Chromium unit tests: PASS, 14 files / 124 tests.
- Integration tests in Chromium: 130 passed, 8 of them new, 2 skipped, 2 failed.
  The failures are the same two in `snapshot.spec.ts`, for the same reason.
- `yarn verify:consumer` and `yarn verify:consumer:app`: PASS.
- Not re-run: `scripts/verify-cw-app.mjs`.

Re-run on 2026-12-29 for the long-document patch (`0.27.0-cw.4`), Linux, Node
22.24.0 and Chromium 1243 in place of the build Playwright pins:

- TypeScript build: PASS.
- Node/happy-dom unit tests: PASS, 56 files / 586 tests, 2 of them new.
- Chromium unit tests: PASS, 14 files / 124 tests.
- Integration tests in Chromium: 122 passed, 2 skipped, 2 failed. Both failures
  are in `snapshot.spec.ts`, which downloads its input from
  `test.affineassets.com`; that host was blocked here.
- `yarn verify:consumer` and `yarn verify:consumer:app`: PASS.
- Not re-run: `scripts/verify-cw-app.mjs`.

Re-run on 2026-12-15 for the embed-link fix (`0.27.0-cw.3`), Node 22.23.1:

- Node 22.23.1 / Yarn 4.13.0 install: PASS, `--immutable`; `yarn.lock` unchanged.
- TypeScript build: PASS, 70 projects.
- Node/happy-dom unit tests: PASS, 56 files / 584 tests. The URL spec adds 4
  tests for `normalizeHttpUrl`, including the reported payload.
- Chromium unit tests: PASS, 14 files / 124 tests.
- Two `yarn build:packages` runs, incremental and forced: identical digest,
  above. One transformation count moved: compiled JavaScript specifiers
  3,714 to 3,718, the four new `affine-shared/utils` imports. A build of
  `c72c2fb2` in the same environment reproduced the `936f878e…` digest of
  `0.27.0-cw.2` as the baseline for that comparison.
- `yarn verify:consumer`: PASS, 400 packages. The esbuild editor bundle is
  2.42 MB.
- `yarn verify:consumer:app`: PASS, no console errors.
- Not re-run: `scripts/verify-cw-app.mjs`. CW re-vendors these artifacts and
  runs its own suite on that change instead.

Re-run on 2026-10-26 for the zod 4.6 move (`0.27.0-cw.2`), Node 22.23.1:

- Node 22.23.1 / Yarn 4.13.0 install: PASS. `yarn.lock` changes in one entry,
  `zod@npm:^3.25.76` (3.25.76) to `zod@npm:^4.6.6` (4.6.7).
- TypeScript build: PASS, 70 projects, forced.
- Node/happy-dom unit tests: PASS, 56 files / 580 tests. The new
  `affine/all` zod-behaviour spec adds one file and 20 tests; it passes
  unchanged against the snapshots recorded on zod 3.25.76.
- Chromium unit tests: PASS, 14 files / 124 tests.
- Two `yarn build:packages` runs: identical digest, above.
- `yarn verify:consumer`: PASS, 402 packages. The esbuild editor bundle grows
  from 1.77 MB to 2.39 MB; zod 4 is larger than zod 3.
- `yarn verify:consumer:app`: PASS, no console errors.
- Not re-run: `scripts/verify-cw-app.mjs`. CW re-vendors these artifacts and
  runs its own suite and Next.js build on that change instead.

Re-run on 2026-10-01 against the `v0.27.4` import, Node 22.23.1, with the same
results as for the first import except where noted.

- Node 22.23.1 / Yarn 4.13.0 immutable install: PASS.
- TypeScript build: PASS, 70 projects.
- Node/happy-dom unit tests: PASS, 55 files / 560 tests. The priority-queue
  backport restored `affine/blocks/surface`'s vitest config; its six files and
  40 tests were not collected before (49 files / 520 tests).
- Chromium unit tests: PASS, 14 files / 124 tests.
- Disposable consumer proof, `yarn verify:consumer`: PASS. All 70 tarballs
  install with scripts disabled, every entry point and declared `types` path
  resolves, and esbuild links the editor into a 1.77 MB bundle. The install is
  now 402 packages.
- Installed internal compiled/declaration references to `@blocksuite/*`: zero,
  apart from the external `@blocksuite/icons`.
- Source tree after builds: unchanged and exact.

- Consumer application proof, `yarn verify:consumer:app`: PASS. An application
  built only from published packages mounts an editor, registers its custom
  elements, renders the document, accepts typed input into the block model, and
  re-renders on a model mutation.
- Real consumer proof, `scripts/verify-cw-app.mjs`: PASS. The CW application's
  own suite runs 36/36 and its Next.js 16.3.8 production build succeeds against
  the staged artifacts, with every distribution package asserted to have
  resolved from them. See "The real consumer" below.

The application proof was added because the consumer proof stops one step short
of the question. It links the packages and measures the bundle, which shows the
modules were reachable, not that the editor works. Building an actual
application immediately surfaced three things the link-only proof could not.

`react` was a hard requirement that no package declared. Zero of the 70
manifests named it in `dependencies`, `peerDependencies` or
`optionalDependencies`, yet `blocksuite-affine-components` re-exported
`@blocksuite/icons/rc` from its public icon barrel, so any bundle reaching the
view extensions failed to resolve `react/jsx-runtime`. The monorepo hid this:
the root manifest carries `react` as a development dependency. The existing
proof missed it because its probe re-exports four packages whose entry points
never reach that barrel.

The fix was the fork patch rather than the builder-declared peer dependency.
Declaring the peer would have made the requirement visible and installable
while leaving it mandatory for every consumer; the patch removes it. The
re-exported module contributes one symbol, `getAttachmentFileIconRC`, used
nowhere in the tree, and it is now reachable at an opt-in `./icons/rc` subpath,
so React consumers keep it and Lit consumers never pull it in. The cost is the
one this record exists to track: the imported tree SHA moved, and the patch is
recorded in `provenance/FORK_PATCHES.md`.

Both directions are verified. Without React installed, the proof application
bundles and mounts an editor from a 403-package install. With React installed,
`@cloaked-workspace/blocksuite-affine-components/icons/rc` resolves and still
exports `getAttachmentFileIconRC`.

The distribution also ships no CSS and no editor element. Theme tokens come from
the external `@toeverything/theme`, and the consumer must supply both an
ancestor carrying `.affine-page-viewport`, which the root block requires and
throws without, and a container built on `BlockStdScope`. Neither is a defect —
AFFiNE supplies its own — but neither was documented, and an application cannot
be assembled without knowing them. `BUILDING.md` now records all three.

## The real consumer

This record carried two claims for a long time that nothing could repeat, from a
manual run against the CW application: tests 16/16, and a passing Next.js
16.2.12 production build. They are now superseded rather than retained.

`scripts/verify-cw-app.mjs` runs the real consumer against staged artifacts.

Against the `v0.27.4` artifacts, on macOS with Node 22.23.1 and npm 10.9.8 and
the application at `32360b81`, both without the license notice (`848f1b64…`)
and with it (`a6c36a62…`), with identical results:

- 70 of 70 distribution packages declared and resolved from the artifact
  directory.
- Install: PASS, 861 packages; one copy of yjs.
- Test suite: PASS, 36/36.
- Next.js 16.3.8 production build: PASS, 29 routes.

The first attempt reported all 70 packages as stray although the install had
used the artifacts. npm writes each `file:` dependency relative to the project's
real path, and on macOS both the temporary directory and `/tmp` are symlinks
into `/private`; an artifact directory spelled under `/private/tmp` therefore
never matched. The check now compares real paths on both sides. It failed
closed, which is the right direction, but it was a harness defect and not a
finding about the distribution.

The earlier run, against the first import: on macOS, Node 20.18.2 with npm
11.12.1, against artifacts whose content digest is
`4b7a0f7f105c66eb87ae63cee742a6d52b55f1f1acf5f30225209c85eb9b2c24`:

- 70 of 70 distribution packages declared by the application, all under the
  distribution names.
- Install: PASS, 860 packages.
- **Every distribution package resolved from the artifact directory**, asserted
  from npm's `node_modules/.package-lock.json` rather than inferred.
- Test suite: PASS, 23/23.
- Next.js 16.2.12 production build: PASS, 26 routes.

The middle line is what makes the other two mean anything. The application
already declares the distribution names, so a harness that installed whatever it
normally installs would produce an identical-looking PASS having tested nothing.
An earlier run did exactly that shape of thing and could not be distinguished
from a real one until the assertion existed. The check was confirmed non-vacuous
against a deliberately wrong artifact directory: 70 of 70 flagged.

The suite is 23 tests, not the 16 this record claimed; it grew. Four of them
independently verify findings recorded above — that no React reaches the editor
bundle, that the editor's imports register the custom elements, that the
Vanilla Extract styles survive tree shaking, and that a content digest matches.
The consumer testing the same properties from the outside is worth more than
this repository testing them from the inside.

Two things the run surfaced without failing. The application's Node, 20.18.2, is
below what one of its lint dependencies asks for, which npm reports and nothing
enforces. And `ydocs`, a sibling the tests reach by relative path, installs its
own dependency graph, which is where "Yjs was already imported" comes from: the
application graph itself holds exactly one yjs. That warning is therefore not
evidence for the yjs concern recorded below, and the concern is not evidence
for the warning. They are separate.

Writing the script immediately surfaced two things the manual claims had not.
`@blocksuite/global` shipped a `types` field pointing at a file that does not
exist in the package, invisible under `node16` and `bundler` resolution and
broken under classic `node`; the builder now drops such fields. And the
distribution is bundler-only: compiled output uses extensionless and
directory-relative specifiers, so 6 of 70 packages load under Node's ESM
resolver. Every bundler resolves them, which is why no earlier check noticed.

## Tooling audit gate

The original disposable CW lock reported nine high-severity package nodes. All
derive from the `brace-expansion` denial-of-service advisory through
`minimatch` and the ESLint/`eslint-config-next` development toolchain. The
affected nodes are not part of the deployed CW runtime.

Testing ESLint 10 removed three audit nodes but was not a valid remediation:
the current Next ESLint plugins reject ESLint 10 and six vulnerable plugin
nodes remain. Forcing `minimatch@10` into those plugins is also incompatible
with their CommonJS callable API.

Therefore no publication workflow is enabled. Before publication CI is added,
the owner must choose one reviewed remediation:

1. upgrade to a future compatible `eslint-config-next`/plugin set whose glob
   graph is fixed; or
2. replace that downstream lint stack with an equivalent maintained
   configuration and demonstrate lint parity.

This is a build/tooling availability risk, not evidence of a CW runtime
vulnerability.

## Remaining release gates

- Review the final diff and commit hashes locally.
- Approve package compatibility and versioning policy.
- Configure npm Trusted Publishing independently for all packages, with no
  long-lived token.
- Add provenance/SBOM generation and signature verification. **SBOM done:**
  `build:packages` emits a deterministic CycloneDX 1.6 `sbom.cdx.json` covering
  all 70 packages with archive hashes, licences, upstream names and published
  content digests, plus their external requirements as declared ranges;
  `inventory.json` records its `sbomSha256`. Two builds produced byte-identical
  documents. Signature verification and npm provenance attestations remain, and
  both depend on publication being configured.
- ~~Repeat the disposable CW proof from clean, published-shape artifacts.~~ Done:
  `scripts/verify-cw-app.mjs`, recorded under "The real consumer". Not yet run in
  CI, which would need the application available to the workflow.
- Decide whether `yjs` should be a peer dependency of the 21 packages that
  declare it as a regular one. Duplicate copies break Yjs constructor checks, and
  a monorepo hides the risk by hoisting to one copy. No duplicate has been
  observed inside a consumer's own graph, so this is a latent hazard rather than
  a defect, and closing it means patching 21 upstream manifests.
- Approve and test an archival immutable GitHub Release process separately.
