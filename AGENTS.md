# Instructions for agents

## Language

Write everything in this repository in English: documentation, code comments,
commit messages and pull requests.

## Changelog

- A pull request that changes what users of the packages notice adds a line to
  `CHANGELOG.md` in the same pull request, under `## Unreleased`.
- A pull request that raises `distributionVersion` in
  `scripts/build-cw-packages.mjs` moves those lines to a new `## <version>`
  heading. The test workflow fails if the current version has no heading.
- Write one short line per change, for someone who uses the editor.
  Technical detail belongs in `provenance/FORK_PATCHES.md`.

## README

Do not put version numbers of this fork, checksums or per-version changes in
`README.md`. Change it only when the fork itself changes, for example when it
moves to a newer AFFiNE version or gains a major capability.
