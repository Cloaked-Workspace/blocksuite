# Fork patches applied to the imported AFFiNE subtree

The `blocksuite/` tree was imported unchanged from AFFiNE commit
`b4c8548c09da21b2898443559a5b846f0ccf5dd8` (tag `v0.27.4`), subtree SHA
`044535822a52dc3134ef70d994901828db35c1ac`. The patches below are applied on
top of that import, so the built tree is
`e80c2db3dfeb5fa51b881ecba794c64a50fb4dcc`.

Reviewing the import mechanically therefore takes two steps rather than one:
verify `04453582…` against upstream, then review the twenty-five commits listed here.
Nothing else in `blocksuite/` deviates.

`scripts/build-cw-packages.mjs` refuses to build unless the tree matches the
patched SHA exactly, and `inventory.json` records both SHAs.

## `9d5fc7a2b395d68848af3cfd6d77238b27832653` — bound the polynomial regexes

Addresses the three CodeQL polynomial-ReDoS findings. Each is only pathological
on input no real document produces, so the patches bound the work instead of
restructuring the code. Matches are identical on realistic input.

| File | Change |
|---|---|
| `affine/shared/src/utils/url.ts` | trailing-delimiter run bounded to 32 |
| `affine/shared/src/adapters/pdf/css-utils.ts` | `var(` match anchored to offset 0 |
| `affine/inlines/footnote/src/adapters/markdown/preprocessor.ts` | leading token bounded, label to 128 |

Worst case measured on Node 22.23.1, before and after: 10 174 ms → 0.0 ms,
45 637 ms → 1.1 ms, and 2 548 ms → 93.7 ms respectively. All three now scale
linearly.

## `f8ba0cb247d8023c8b6f3893ed25158641b64906` — raise the footnote bound to 2048

The leading bound applies to the token before the reference, which is the URL
this preprocessor exists to handle. 512 truncated real URLs carrying query and
tracking parameters. Cost is linear in the bound, so the adversarial 80k-token
case moves from 93 ms to 384 ms — still far from a freeze.

The other two bounds are deliberately left low. `url.ts`'s 32 covers the
delimiters *after* a URL rather than the URL itself, and raising it to 512 costs
100x for no reachable gain; 128 is a footnote label.

## `7e5a6f433259d244c0da9db4ecbca011f60eea1b` — align the console whitelists

Every imported vitest config turns unexpected console output into a thrown
error, but they whitelist different messages, so three configs failed on CI
with all of their tests passing.

| File | Change |
|---|---|
| `affine/shared/vitest.config.ts` | allow the KaTeX quirks-mode warning |
| `affine/gfx/group/vitest.config.ts` | allow the KaTeX quirks-mode warning |
| `affine/gfx/pointer/vitest.config.ts` | allow the KaTeX quirks-mode warning |
| `affine/all/vitest.config.ts` | allow MSW's redundant query-parameter notice and the `nonexistent-blob-id` lookup |

## `c2c50a59d948bf60ef1561731798def52e7f810e` — drop the React icon re-export

`affine/components/src/icons/index.ts` re-exported `./file-icons-rc`, which
imports `@blocksuite/icons/rc` and so `react/jsx-runtime`. Thirty-six modules
import that barrel and the view extensions reach it, so every consumer needed
React installed to bundle the editor at all. No distribution package declares
`react`; the monorepo's root manifest carries it as a development dependency,
which is why the edge always resolved here and failed only outside.

The re-exported module contributes one symbol, `getAttachmentFileIconRC`, used
nowhere in the tree — it exists for AFFiNE's React application. The patch drops
the re-export and adds an opt-in `./icons/rc` export entry, so the capability
survives and only a consumer that asks for it pulls React.

| File | Change |
|---|---|
| `affine/components/src/icons/index.ts` | drop `export * from './file-icons-rc'` |
| `affine/components/package.json` | add the `./icons/rc` export entry |

`yarn verify:consumer:app` covers the result: the proof application declares no
React and mounts an editor.

## `28fb823b7b219780b0a8241e6a5d4aecb2fcfeb5` — pin the drag-and-drop plugins

v0.27.4 moved `@blocksuite/std` to the 2.x drag-and-drop core but declared its
plugins with open ranges whose newest releases require a different core:
auto-scroll `^3.0.0` resolves to 3.2.1, which needs core `^4.0.0`, and hitbox
`^2.0.0` resolves to 2.2.2, which needs core `^3.1.0`. A fresh install therefore
holds three cores. The core keeps its drag registry in module state, so the
auto-scroll monitor watches a core no drag ever starts in and never scrolls.

AFFiNE cannot see this: its root `resolutions` force every copy to a patched
1.4.0. That override does not reach a consumer of the published manifests.

The patch pins both plugins to the last releases on core `^2.0.0`, which are
also the versions AFFiNE's own v0.27.4 lockfile records. A fresh install of the
published ranges resolves one core, 2.0.2.

| File | Change |
|---|---|
| `framework/std/package.json` | auto-scroll `^3.0.0` → `3.0.0`, hitbox `^2.0.0` → `2.0.0` |

The pins should be lifted together, to a plugin pair that shares a core, rather
than one at a time.

## `38d907c6aa2ec36397738035d7b29a1a540424a2` — backport the priority-queue fix

AFFiNE's own fix, `b4331cbe1ea7ba2db115be6d74e3544b41f1d495` (#15568), applied
unchanged with its upstream authorship. It landed on canary on 2026-09-07,
after `v0.27.4` was tagged.

`PriorityQueue.bubbleDown` initialised `swap` to `-1` but tested it against
`null`, so the right child was never compared with the element being sunk and
a node could sink below a child larger than itself. The queue backs the A*
router for orthogonal connectors, so routes stayed valid but lost their
shortest / fewest-bends guarantee.

| File | Change |
|---|---|
| `affine/blocks/surface/src/utils/priority-queue.ts` | compare `swap` against `-1` |
| `affine/blocks/surface/src/__tests__/priority-queue.unit.spec.ts` | two regression tests |
| `affine/blocks/surface/vitest.config.ts` | restored, so the package's six test files run at all |

The restored config re-enables 40 tests that had not run upstream since
2025-03-08. With the one-line fix reverted, both regression tests fail.

This patch is already upstream. It falls away at the next import from an
AFFiNE release that contains `b4331cbe`; that import should verify the
upstream file matches and drop the entry rather than carry it.

## `5efe9989fbdfd0ca9005209ab519e5f47f0a6ad3` and `7f9e49ef472e9ec66e15c010481503a1a00ea936` — move from zod 3 to zod 4.6

Every zod below 4.6.6 is covered by GHSA-mrhx-c7xc-m3w5, no patched 3.x
exists, and zod is the only advisory CW's production audit reports against
these packages. The 22 workspaces that declared `zod ^3.25.76` now declare
`^4.6.6`; the lockfile's single zod entry resolves 4.6.7. The plan and its
decisions are CW's `docs/blocksuite-zod4-migration-plan.md`.

The first commit adds `affine/all/src/__tests__/zod-behaviour.unit.spec.ts`,
which snapshots the results of every schema whose semantics differ between
the two majors. It was written and recorded on zod 3.25.76; the second commit
changes the dependency and the source and passes it unchanged.

| Change | Files |
|---|---|
| `z.function()` is no longer a schema; fields that were only checked for being functions become `z.custom` with that check | `framework/store/src/model/block/zod.ts`, `affine/blocks/{paragraph,database}/src/view.ts`, `affine/widgets/linked-doc/src/view.ts`, `affine/data-view/src/core/logical/composite-type.ts` |
| single-argument `z.record()` gains a string key | `framework/store/src/transformer/type.ts`, `affine/shared/src/services/link-preview-service/link-preview-storage.ts` |
| `ZodEffects`, `ZodTypeDef`, `AnyZodObject`, `KeySchema` replaced by `z.ZodType` | `framework/std/src/inline/{extensions/type,services/attribute,utils/dynamic-schema}.ts` |
| schema internals reached through `unwrap()` and `def` | `affine/shared/src/utils/zod-schema.ts`, `affine/shared/src/services/edit-props-store.ts` |
| missing-key semantics, below | `affine/shared/src/utils/zod-schema.ts`, `affine/blocks/code/src/code-block-inline.ts`, `affine/inlines/latex/src/inline-spec.ts` |
| `zod` range | 22 `package.json` files, root `yarn.lock` |

zod 4.6 rejects a missing object key unless the key's schema is optional, even
when that schema accepts `undefined` (`z.undefined()`, `z.unknown()`,
`z.any()`, `z.custom()`, a union with `z.undefined()`). Two places relied on
the zod 3 behaviour: `makeDeepOptional` made unions optional with
`.or(z.undefined())`, and the code-block and latex-editor unit specs declared
their marker attribute as a bare `z.undefined()`, which would have failed
attribute validation for every delta in those editors. Both now use
`.optional()`, which accepts the same input on either major. The other bare
`z.custom` fields are either already optional or, as with `UserInfoSchema`,
never parsed.

Deprecated but working APIs (`z.nativeEnum`, `.merge()`, `ZodTypeAny`) are
deliberately left in place to keep the patch small to carry.

AFFiNE is still on zod 3, so this patch has no upstream counterpart. Every
re-import must carry it: rebase both commits, then let the TypeScript build
and the pinned tests find any zod 3 usage the new upstream added.

## `3ac9d5aa578173677a72ffb07acd31fc54ea2adf` — open embed card links only over http(s)

The YouTube, Loom, Figma and GitHub embed cards opened their stored `url` with
`window.open(link, '_blank')` after checking only `/^[a-zA-Z]+:\/\//`. Any
editor of a shared document can set that URL, and `javascript://x/%0a<code>`
passes the check; without `noopener` the new window inherits the opener's
origin and runs the script as whoever double-clicks the card. Reported as F3
in CW's security review of 2026-12-14.

| File | Change |
|---|---|
| `affine/shared/src/utils/url.ts` | add `normalizeHttpUrl`: `normalizeUrl`, returning '' unless the result is an absolute `http:` or `https:` URL |
| `affine/shared/src/__tests__/utils/url.unit.spec.ts` | cover it, including the reported payload |
| `affine/blocks/embed/src/embed-{youtube,loom,figma,github}-block/embed-*-block.ts` | `open` uses it, does nothing on '', and opens with `noopener,noreferrer` |

The bookmark block, the link preview, the inline link and the footnote node
already pass the URL through `normalizeUrl` (and the last two through
`isValidUrl`), which refuses `javascript:`, so they are left as they are. Left
too: the iframe embed's `open`, which opens its stored URL with
`noopener,noreferrer` but no scheme check; the GitHub card's assignee link,
which always opens `https://www.github.com/…`; and the attachment block's
`blob:` URL, which the block creates itself.

AFFiNE `v0.27.4` has the same code, and so did `canary` on 2026-12-15, so the
patch has no upstream counterpart yet. A re-import should check whether
upstream changed these four `open` methods, and drop or rebase the patch
accordingly.

## `26e6db54a3aa3e9d146af6ffc627e9ce3880b102` — keep long documents responsive

Pressing Enter re-renders every block of the note, and two reads made during
each of those renders were themselves linear in the number of blocks, so one
edit was quadratic in the length of the document.

| File | Change |
|---|---|
| `framework/store/src/model/store/crud.ts` | `DocCRUD.root` remembers the root's id and scans all blocks again only when that block is gone or no longer has the root role |
| `affine/blocks/paragraph/src/paragraph-block.ts` | compute collapsed siblings for headings only; text paragraphs no longer carry `data-has-collapsed-siblings`, which only styles a heading's icon |
| `framework/store/src/__tests__/collection.unit.spec.ts` | the root is found again after removal and replacement, and is not scanned for once known |
| `integration-test/src/__tests__/main/editor-semantics.spec.ts` | headings still follow their siblings, text paragraphs do not look at theirs |

One behaviour differs for a document that breaks the schema by holding two
root blocks: `root` used to return whichever came last at each read, and now
keeps returning the first one it found while that block exists.

The integration tests are not part of `yarn test:unit:browser`; run them from
`blocksuite/integration-test` with `vitest run --browser=chromium`.

AFFiNE `v0.27.4` has the same code, and so did `canary` on 2026-12-29, so the
patch has no upstream counterpart yet.

## `e4eeabd684dc567d1edd4e5529e149352ced659f` — wait only for the selected blocks

Every selection change, so every typed character, awaited `host.updateComplete`.
That promise visits every block of the document. `RangeBinding` now awaits the
blocks that hold the selection. It still awaits the whole host when one of them
is not mounted, or when the host or an ancestor block has an update pending that
could mount, move or remove it.

| File | Change |
|---|---|
| `framework/std/src/inline/range/range-binding.ts` | the two selection handlers wait through `_waitForSelectedBlocks`; the composition handlers are unchanged |
| `integration-test/src/__tests__/main/text-selection.spec.ts` | new: the caret after typing, split, merge, undo, typing over several blocks, a remote edit, a new block and a move; and typing does not visit other blocks |

All of those tests except the last also pass on the code before the patch.
AFFiNE `v0.27.4` has the same code.

## `e3df3fff838a339a56e7c343ecc7715e0b032111` — show that an image is being uploaded

An image from the slash menu or a drop appeared only when its upload had
finished, and a pasted one was a grey card without a spinner. The block is now
added first and uploaded after. Until then it shows the local file with a
spinner and a text, and afterwards it keeps that picture instead of downloading
it again. If the upload fails it shows an error card.

| File | Change |
|---|---|
| `affine/shared/src/utils/block-upload.ts` | new: the uploads of this tab, in memory per document. Writes the blob id outside the undo history, and only to a block that exists; for a block that was undone or deleted it waits for a redo or undo to bring it back |
| `affine/shared/src/adapters/middlewares/upload.ts` | pasted files go through it. The upload is no longer aborted when the block's view is removed, which also happened when the block was moved |
| `affine/components/src/resource/resource.ts` | `showLocalBlob` and `clearUrl` |
| `affine/blocks/image/src/utils.ts` | `addSiblingImageBlocks`, `addImageBlocks` and `addImages` read the image size, add the blocks, and return before the upload is done |
| `affine/blocks/image/src/{image-block,image-edgeless-block}.ts`, `components/{page-image-block,image-loading}.ts` | show the upload |
| `affine/blocks/image/src/{image-block-config,view,index}.ts`, `package.json` | `ImageViewExtension` takes `getText(key)` for the texts `image`, `uploading` and `uploadFailed`; the package now depends on `zod` |
| `integration-test/src/__tests__/main/image-upload.spec.ts` | new |

While the upload runs, and after one that failed or was cut off by closing the
tab, the document holds an image block without a `sourceId`. Pasting already
did that; inserting from the menu and dropping now do too.

AFFiNE `v0.27.4` has the same code.

## `f4e6f7eb25d8476c436b7ec47b957fe8d9f22c8b` — clear browser storage between integration tests

Five of the six tests in `shape-dom.spec.ts` failed in some file orders. An
edgeless editor saves its viewport to `localStorage` when it is removed, and
restores it for a document with the same id. Every integration test uses
`doc:home`, and all files share one page, so the viewport that a test in
`mindmap.spec.ts` pans to x = -464 was still used by later files. The shapes
at x = 150 were then outside the viewport, and the DOM renderer rightly did not
draw them. In the orders that passed, `surface-ref.spec.ts` ran in between and
overwrote the saved viewport.

| File | Change |
|---|---|
| `integration-test/src/__tests__/utils/setup.ts` | `cleanup` clears `localStorage` and `sessionStorage` after the editor is removed |

Restoring the viewport is what the editor should do, so no published code
changes and the version stays `0.27.0-cw.6`. AFFiNE `v0.27.4` has the same
test code.

## `66ed6f6128bdac68cc07341f490feba1335849d6` — make whiteboard taps work with touch and Apple Pencil

Found with the iPad lab (`scripts/ipad-lab/`) on an iPad Pro 11-inch M4 with
Apple Pencil Pro. Mouse input behaves exactly as before.

| File | Change |
|---|---|
| `framework/std/src/event/control/pointer.ts` | group touch and pen contacts into double taps by kind, within 16px (pen) or 32px (touch) instead of by `pointerId` and 2px; a contact that travels up to 10px still counts as a click |
| `framework/std/src/gfx/interactivity/gfx-view-event-handler.ts` | hit-test at a touch or pen `pointerdown`, since the hover stack only follows `pointermove` |
| `affine/gfx/shape/src/text/edgeless-shape-text-editor.ts` | after a touch or pen press, Enter inserts a line break in a mind map node |
| `affine/gfx/shape/src/element-view.ts` | start recording the last press kind per editor host |
| `affine/gfx/shape/src/draggable/shape-menu.ts` | on coarse pointers, name each shape and frame the chosen one |
| `framework/std/src/__tests__/pointer-click.unit.spec.ts` | new: double-tap grouping for touch, pen and mouse |
| `framework/std/src/__tests__/gfx/view-event.unit.spec.ts` | new: touch and pen taps reach the element without hover |

Tap distances come from the lab's device reports: Pencil taps travel a median
2.2px between down and up, and finger double taps land up to 26px apart.

## `d1c35de405dc4f1bb23854ceab4e4bdc569f46f6` — stop iPad Safari losing whiteboard content

| File | Change |
|---|---|
| `affine/blocks/surface/src/renderer/canvas-renderer.ts` | re-attach stacking canvases when a pan ends; draw every layer on the main canvas while they are detached; redraw the main canvas whenever a render resizes it |
| `affine/gfx/shape/src/element-renderer/shape/index.ts` | let a shape's text line borrow half the horizontal padding before wrapping |

On iOS below 50% zoom a pan detaches the stacking canvases, and only the end
of a zoom re-attached them; the next render, typically a selection, then left
everything invisible. Reproduced in Chromium with iPad Safari's user agent,
`navigator.vendor` and touch points. Text wrapping differs because Safari
measures a line slightly wider than the Chromium that sized the shape.

## `9e48f4a59158ebadd72a1aa8e529eaa030b20ef2` — make the mind map and template menus work by touch

Written directly on the `v0.27.4` import and confirmed on the iPad. Mouse input
behaves exactly as before.

| File | Change |
|---|---|
| `affine/widgets/edgeless-toolbar/src/draggable/draggable-element.controller.ts` | deliver the click a tap produces, which the prevented `touchstart` suppressed, so a tap on a toolbar pile opens its menu |
| `affine/gfx/mindmap/src/toolbar/mindmap-menu.ts` | on a coarse pointer, name every item and insert a style, text or media in the view centre on tap (at 100% below 50% zoom); close the menu after a successful import |
| `affine/gfx/template/src/toolbar/template-panel.ts` | on a coarse pointer, name every template and insert it on tap; say when no templates are available |

The lab's own replacement menus hid mind map import; restoring the native menus
and making them work by touch brought it back. BlockSuite ships no templates,
so the panel stays empty until CW registers its own.

## `01325d8701a0a68a8b537ea06843ea081ac4712f` — keep the store fast with thousands of blocks

Adding a block copied the map of all blocks, and looking up a parent walked the
document from the root. Loading or pasting a long document did both for every
block.

| File | Change |
|---|---|
| `framework/store/src/model/store/store.ts` | the block map is changed in place, with a version signal beside it; `blocks` is computed from the two |
| `framework/store/src/model/store/crud.ts` | `getParent` remembers the parent of a block and checks that it still holds the block before using it |
| `framework/store/src/__tests__/doc.unit.spec.ts` | the parent after a move, a removal and an undo; what a subscriber to `blocks` sees |

AFFiNE `v0.27.4` has the same code.

## `1d5466df780ccb3aa5805023bb0d801fe12da667` — update the toolbar once for a change to many blocks

| File | Change |
|---|---|
| `affine/widgets/toolbar/src/toolbar.ts` | the render effect and `refreshBlocks` run once per microtask |

A command that changes every selected block made the toolbar recompute itself
and the rects of the selection for each of them. Changing the heading level or
the indentation of a few hundred blocks hung the page. AFFiNE `v0.27.4` has the
same code.

## `2f4614767c1a7621c6fde4cd4b5dcd5fe46d93ef` — print the whole width of a table

| File | Change |
|---|---|
| `affine/blocks/table/src/table-block-css.ts` | in print, no sideways scrolling, and the columns share the width there is |

## `71c6d3effd6c34437d13d7c5fbb43afe45b2ef65` — draw blocks far from the screen as plain markup

Every block was a live editor with its own components, whatever its distance
from the screen. `LightBlocksExtension({ parents, threshold })` mounts, in a
block of one of the `parents` flavours with more than `threshold` children, only
the children near the screen, the selection and the pointer. The others are
drawn as plain elements with the same markup and height (`data-light-block-id`
instead of `data-block-id`). They stay in the page, so find in page, print and
scroll positions work. Without the extension nothing is drawn as plain markup,
but the rewritten commands below are used all the same.

| File | Change |
|---|---|
| `framework/std/src/view/light-blocks.ts`, `view/element/{lit-host,block-component,consts}.ts`, `view/index.ts`, `scope/std-scope.ts` | new: the extension, which blocks are mounted, and the redraw of a plain block when its model changes. A flavour without a renderer, or a renderer that returns null, gives a component as before |
| `framework/std/src/view/view-store.ts` | `getElement(id)`: the element of a block whether it is mounted or not. `getBlock(id)` still returns a component, and mounts one if there is none; `peekBlock(id)` does not |
| `affine/blocks/{paragraph,list,table}/src/light-*.ts`, `affine/inlines/preset/src/light-text.ts` | the plain markup. A link goes through `normalizeUrl` as in `affine-link`; text is set as text, never as HTML |
| `framework/std/src/inline/range/*.ts`, `inline/{inline-editor,services/render}.ts` | a text selection whose blocks are not all mounted; the selection is put back when its blocks have been rendered again |
| `affine/shared/src/commands/**`, `affine/inlines/preset/src/command/*.ts`, `affine/blocks/note/src/{commands/*,note-keymap}.ts`, `affine/blocks/root/src/configs/toolbar.ts` | copy, delete, format, heading level, indentation and alignment act on the models of the selection |
| `affine/widgets/{drag-handle,page-dragging-area,remote-selection}`, `affine/inlines/comment`, `affine/shared/src/services/comment-service`, `affine/components/src/peek`, `affine/rich-text` | use `getElement` or the models where a component was assumed |
| `integration-test/src/__tests__/main/light-blocks.spec.ts` | new |

Images, code blocks, formulas and every other flavour are still mounted
wherever they are. AFFiNE `v0.27.4` has nothing like it.

## `f80ba1d98b54fb70577573d0f8b02bc2fa2b4280` — on a touch screen, mount blocks only where one writes

Each place a reader passed got components, and the browser gives their memory
back late. On a touch screen, blocks near the screen stay plain until the
selection or a tap is among them. With a mouse nothing changes, since the drag
handle, the table controls and the link card answer to hovering.

| File | Change |
|---|---|
| `framework/std/src/view/light-blocks.ts` | whether a mouse is in use, from `(pointer: coarse)` at the start and then from the last `pointermove`; a click on plain markup that is not text to write in is given to the component that replaces it; a block that holds the browser's selection is left to `RangeBinding` |
| `framework/std/src/inline/range/range-binding.ts` | also mounts the ends of the selection on `focusin`: a tap can place the caret before the editor has the focus |
| `affine/blocks/paragraph/src/{paragraph-block,styles}.ts` | the rule for heading icons is in the shared styles, not in a style element for every paragraph |
| `integration-test/src/__tests__/main/light-blocks.spec.ts` | the caret and the checkbox on a touch screen |

## `d92ebc9f03291e9a00f3cd341e76acae09ec89e9` — fetch images near the screen, release them far from it

Every image was fetched when the document opened and kept. A picture takes the
memory of all its pixels, so a long document with photos was closed on a phone.

| File | Change |
|---|---|
| `affine/blocks/image/src/image-loader.ts` | new: fetches within two screens, releases outside them, and puts every picture in place for a print. An upload that has not succeeded is never released |
| `affine/blocks/image/src/image-block.ts` | uses it, and knows the size to keep while the picture is not there |
| `affine/blocks/image/src/components/page-image-block.ts` | an empty box of the picture's proportions in its place; no `loading="lazy"`, since WebKit leaves such pictures out of a print |
| `framework/sync/src/blob/{source,engine}.ts` | an optional `url` for a blob. Without it images behave as before, since a print does not wait for what a script fetches |
| `integration-test/src/__tests__/main/image-upload.spec.ts` | fetching, releasing, the height and the print |

## `778471461b0eca02f321eb3f54718939b1110e0f` — open the slash menu from a button, and translate it

Everything the menu offers could only be reached by writing "/", and its texts
were English. The button beside a block only gave an empty line.

| File | Change |
|---|---|
| `affine/widgets/slash-menu/src/widget.ts` | `openMenu` opens the menu at a block without a "/" in the text |
| `affine/widgets/slash-menu/src/slash-menu-popover.ts` | takes away what was written to open the menu only if something was; Backspace closes a menu that has no "/" instead of taking the line; names with characters that mean something in CSS |
| `affine/widgets/slash-menu/src/extensions.ts` | `getItems`, `isDisabled`, `placeCaret` and `run` on `SlashMenuExtension`, for a menu of the application's own. `run` is synchronous when the block is on the page, so that a press still opens a file picker, and mounts a light block |
| `affine/widgets/slash-menu/src/{types,utils,view,index}.ts` | `transformItem`, an option that changes an item or leaves it out. The groups keep their order and the built-in names still find the items |
| `affine/widgets/drag-handle/src/drag-handle.ts` | the button opens the menu in the next line, or in the hovered block when that is empty |
| `affine/widgets/drag-handle/src/{config,view}.ts`, `components/add-block-widget.ts` | `addBlockLabel`, an option with the button's name |
| `affine/widgets/drag-handle/src/watchers/pointer-event-watcher.ts` | the button is there at the first block the pointer comes to, and neither it nor the handle follows a finger that scrolls a page |
| `affine/widgets/{slash-menu,drag-handle}/package.json` | `zod`, which checks the options |
| `integration-test/src/__tests__/main/slash-menu.spec.ts` | the button, the texts and `run` |

The handle and the button show only in an application that says which mode it is
in, through `DocModeProvider`.

## `d7b25671d6eda65c63931768defb52f864ced15f` — move minimatch and KaTeX off their advisories

minimatch 10 has no release that fixes GHSA-g3hv-75wg-m249 and
GHSA-c859-jr93-m5j4, and KaTeX 0.16 none that fixes GHSA-238p-pmpm-9mq7.

| File | Change |
|---|---|
| `framework/store/package.json` | `minimatch` 11. The flavours the store matches give the same answers on both versions |
| `affine/{blocks,inlines}/latex/package.json`, `playground/package.json` | `katex` 0.18. Its CSS classes have a `katex-` prefix now, so a consumer must take KaTeX's stylesheet from the same version |
| `affine/blocks/note/package.json`, `affine/fragments/outline/package.json` | `@vanilla-extract/css` is a development dependency. The built packages hold compiled styles and import nothing from it, but it brought `css-what` (GHSA-4x64-245j-54h4) |

`micromark-extension-math` still asks for `katex ^0.16.0`. The root
`package.json` has a resolution for it, which a consumer must repeat as an
override of its own.

## `3fd24586cd1e7182afad8dd4e70537e97dc29f79` — find a block's surface once

`GfxBlockElementModel.surface` searched all blocks of the document. The layer
manager asks for it in every comparison when it sorts, so a presentation got
slower with each slide. Adding a tenth slide went from 689 ms to 184 ms in
headless Chromium, and a deck of forty slides became possible to measure.

| File | Change |
|---|---|
| `framework/std/src/gfx/model/gfx-block-model.ts` | the surface is kept per store, and searched for again when the store no longer holds it |
| `framework/std/src/gfx/index.ts` | exports `GfxViewInteractionIdentifier`, with which an application overrides how a block is selected, dragged and resized |
| `affine/blocks/root/src/edgeless/index.ts` | exports `getSortedCloneElements` and `prepareCloneData`, with which an application copies a frame and what is in it |
| `integration-test/src/__tests__/edgeless/frame.spec.ts` | the surface is found without a new search, and a surface that is gone is not held on to |

## Carried across the v0.27.4 import

The first four patches were made against the earlier import of AFFiNE
`00576e1e7842fb63095cdc5d7a236321957b550c` and were cherry-picked onto v0.27.4
without conflict. Upstream had not touched any of the lines they change.

The two iPad patches (`66ed6f61`, `d1c35de4`) were also made against the first
import. They reached `v0.27.4` by merging `main` into `cw/ipad-touch`, again
without a conflict inside `blocksuite/`. The merged tree differs from `main`'s
`b5956570…` by exactly the lines those two commits add and remove, nine files,
so `git diff origin/main <merge> -- blocksuite` reviews them on the new import.

## Upstream status

The first five patches, the embed-link patch, the two long-document patches, the
image-upload patch, the integration-test patch, the three iPad patches, the five
patches for documents of hundreds of pages, the one for their images, the one
for the slash menu and the one for a block's surface are candidates to propose upstream, which would remove the need to carry them. Nothing has been
submitted. AFFiNE's `SECURITY.md` declines AI-generated
security reports, so any submission must be authored and verified by a
maintainer of this fork.
