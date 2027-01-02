# Changelog

What each version of this fork changes compared with AFFiNE's BlockSuite, newest
first. The reasons and the files involved are in
[`provenance/FORK_PATCHES.md`](provenance/FORK_PATCHES.md).

## Unreleased

## 0.27.0-cw.11

- Adding and moving things is faster on a whiteboard with much on it.
- Applications can copy a frame with everything in it, and decide for themselves
  how a whiteboard block is selected, dragged and resized.

## 0.27.0-cw.10

- Known security problems in minimatch, KaTeX and css-what are gone. An
  application that loads KaTeX's stylesheet needs the one from KaTeX 0.18.
- The packages no longer bring their development tools into the application
  that installs them.

## 0.27.0-cw.9

- The plus button beside a block opens the same menu as `/`.
- Applications can show the items of that menu in a menu of their own, for
  example on a phone, and translate its texts or leave items out.

## 0.27.0-cw.8

- Images in documents are loaded near the screen and released far from it, so
  long documents with many pictures take less memory. The application's blob
  source needs a `url` for this.

## 0.27.0-cw.7

- The whiteboard and its mind map and template menus work with touch and Apple
  Pencil on iPad.
- Loading and pasting long documents is faster, and so is changing many blocks
  at once.
- Documents of hundreds of pages open faster and take less memory when the
  application turns on `LightBlocksExtension`.
- Tables print at their whole width.

## 0.27.0-cw.6

- Shows that an image is being uploaded.

## 0.27.0-cw.5

- Typing in long documents is faster.

## 0.27.0-cw.4

- Adding new lines in long documents is faster.

## 0.27.0-cw.3

- Embed cards open only `http(s)` links.

## 0.27.0-cw.2

- Moves from zod 3 to zod 4.

## 0.27.0-cw.1

- First version, based on AFFiNE `v0.27.4`.
- Regular expressions are bounded, so extreme input no longer freezes the page.
- React is no longer required.
- A single drag-and-drop core is used.
- Includes AFFiNE's later priority-queue fix.
