import type { BaseSelection, BlockModel } from '@blocksuite/store';
import throttle from 'lodash-es/throttle';

import { TextSelection } from '../../selection/index.js';
import {
  BLOCK_ID_ATTR,
  domPointToLightText,
  EditorHost,
  LIGHT_BLOCK_ID_ATTR,
} from '../../view/index.js';
import { isActiveInEditor } from './active.js';
import { RANGE_SYNC_EXCLUDE_ATTR } from './consts.js';
import type { RangeManager } from './range-manager.js';
/**
 * Two-way binding between native range and text selection
 */
export class RangeBinding {
  private _compositionStartCallback:
    ((event: CompositionEvent) => Promise<void>) | null = null;

  private readonly _computePath = (modelId: string) => {
    const block = this.host.std.store.getBlock(modelId)?.model;
    if (!block) return [];

    const path: string[] = [];
    let parent: BlockModel | null = block;
    while (parent) {
      path.unshift(parent.id);
      parent = this.host.store.getParent(parent);
    }

    return path;
  };

  private readonly _onBeforeInput = (event: InputEvent) => {
    const selection = this.selectionManager.find(TextSelection);
    if (!selection) return;

    if (event.isComposing) return;

    const { from, to } = selection;
    if (!to || from.blockId === to.blockId) return;

    const range = this.rangeManager?.value;
    if (!range) return;

    const blocks = this.rangeManager.getSelectedModelsByRange(range, {
      mode: 'flat',
    });

    const start = blocks.at(0);
    const end = blocks.at(-1);
    if (!start || !end) return;

    const startText = start.text;
    const endText = end.text;
    if (!startText || !endText) return;

    event.preventDefault();

    this.host.store.transact(() => {
      startText.delete(from.index, from.length);
      startText.insert(event.data ?? '', from.index);
      endText.delete(0, to.length);
      startText.join(endText);

      blocks
        .slice(1)
        // delete from lowest to highest
        .reverse()
        .forEach(block => {
          const parent = this.host.store.getParent(block);
          if (!parent) return;
          this.host.store.deleteBlock(block, {
            bringChildrenTo: parent,
          });
        });
    });

    const newSelection = this.selectionManager.create(TextSelection, {
      from: {
        blockId: from.blockId,
        index: from.index + (event.data?.length ?? 0),
        length: 0,
      },
      to: null,
    });
    this.selectionManager.setGroup('note', [newSelection]);
  };

  private readonly _onCompositionEnd = (event: CompositionEvent) => {
    if (this._compositionStartCallback) {
      event.preventDefault();
      event.stopPropagation();
      this._compositionStartCallback(event).catch(console.error);
      this._compositionStartCallback = null;
    }
  };

  private readonly _onCompositionStart = () => {
    const selection = this.selectionManager.find(TextSelection);
    if (!selection) return;

    const { from, to } = selection;
    if (!to) return;

    this.isComposing = true;

    const range = this.rangeManager?.value;
    if (!range) return;

    const blocks = this.rangeManager.getSelectedModelsByRange(range, {
      mode: 'flat',
    });

    const start = blocks.at(0);
    const end = blocks.at(-1);
    if (!start || !end) return;

    const startText = start.text;
    const endText = end.text;
    if (!startText || !endText) return;

    this._compositionStartCallback = async event => {
      this.isComposing = false;

      this.host.renderRoot.replaceChildren();
      // Because we bypassed Lit and disrupted the DOM structure, this will cause an inconsistency in the original state of `ChildPart`.
      // Therefore, we need to remove the original `ChildPart`.
      // https://github.com/lit/lit/blob/a2cd76cfdea4ed717362bb1db32710d70550469d/packages/lit-html/src/lit-html.ts#L2248

      delete (this.host.renderRoot as any)['_$litPart$'];
      this.host.requestUpdate();
      await this.host.updateComplete;

      this.host.store.captureSync();

      this.host.store.transact(() => {
        endText.delete(0, to.length);
        startText.delete(from.index, from.length);
        startText.insert(event.data, from.index);
        startText.join(endText);

        blocks
          .slice(1)
          // delete from lowest to highest
          .reverse()
          .forEach(block => {
            const parent = this.host.store.getParent(block);
            if (!parent) return;
            this.host.store.deleteBlock(block, {
              bringChildrenTo: parent,
            });
          });
      });

      await this.host.updateComplete;

      const selection = this.selectionManager.create(TextSelection, {
        from: {
          blockId: from.blockId,
          index: from.index + (event.data?.length ?? 0),
          length: 0,
        },
        to: null,
      });
      this.host.selection.setGroup('note', [selection]);
      this.rangeManager?.syncTextSelectionToRange(selection);
    };
  };

  private readonly _onNativeSelectionChanged = async () => {
    if (this.isComposing) return;
    if (!this.host) return; // Unstable when switching views, card <-> embed
    if (!isActiveInEditor(this.host)) {
      this._prevTextSelection = null;
      return;
    }

    // Moving the ends of the selection brings the event back.
    if (await this._mountSelectionEnds()) return;

    await this._waitForSelectedBlocks(this._getNativeSelectionBlockIds());

    const selection = document.getSelection();
    if (!selection) {
      this.selectionManager.clear(['text']);
      return;
    }
    const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    if (!range) {
      this._prevTextSelection = null;
      this.selectionManager.clear(['text']);
      return;
    }

    if (!this.host.contains(range.commonAncestorContainer)) {
      return;
    }

    // From legacy render lit portal
    if (range.commonAncestorContainer instanceof EditorHost) {
      return;
    }

    // range is in a non-editable element
    // ex. placeholder
    const isRangeOutNotEditable =
      range.startContainer instanceof HTMLElement &&
      range.startContainer.contentEditable === 'false' &&
      range.endContainer instanceof HTMLElement &&
      range.endContainer.contentEditable === 'false';
    if (isRangeOutNotEditable) {
      this._prevTextSelection = null;
      this.selectionManager.clear(['text']);

      // force clear native selection to break inline editor input
      selection.removeRange(range);
      return;
    }

    const startElement = getElement(range.startContainer);
    const endElement = getElement(range.endContainer);
    const hasInlineEndpoint =
      !!startElement?.closest('v-text') || !!endElement?.closest('v-text');

    const el = getElement(range.commonAncestorContainer);
    if (!el) return;

    const closestExclude = el.closest(`[${RANGE_SYNC_EXCLUDE_ATTR}="true"]`);
    if (closestExclude && !hasInlineEndpoint) return;

    const closestEditable = el.closest('[contenteditable]');
    if (!closestEditable && !hasInlineEndpoint) return;

    // if neither start nor end is in a v-text, the range is invalid
    if (!hasInlineEndpoint) {
      this._prevTextSelection = null;
      this.selectionManager.clear(['text']);

      selection.removeRange(range);
      return;
    }

    const inlineEditor = this.rangeManager?.getClosestInlineEditor(
      range.commonAncestorContainer
    );
    if (inlineEditor?.isComposing) return;

    const isRangeReversed =
      !!selection.anchorNode &&
      !!selection.focusNode &&
      (selection.anchorNode === selection.focusNode
        ? selection.anchorOffset > selection.focusOffset
        : selection.anchorNode.compareDocumentPosition(selection.focusNode) ===
          Node.DOCUMENT_POSITION_PRECEDING);
    const textSelection = this.rangeManager?.rangeToTextSelection(
      range,
      isRangeReversed
    );
    if (!textSelection) {
      this._prevTextSelection = null;
      this.selectionManager.clear(['text']);
      return;
    }

    const model = this.host.store.getModelById(textSelection.blockId);
    // If the model is not found, the selection maybe in another editor
    if (!model) return;

    this._prevTextSelection = {
      selection: textSelection,
      path: this._computePath(model.id),
    };
    this.rangeManager?.syncRangeToTextSelection(range, isRangeReversed);
  };

  private readonly _onStdSelectionChanged = (selections: BaseSelection[]) => {
    // TODO(@mirone): this is a trade-off, we need to use separate awareness store for every store to make sure the selection is isolated.
    const closestHost = document.activeElement?.closest('editor-host');
    if (closestHost && closestHost !== this.host) return;
    const active = this.host.event.active;
    if (!active) return;

    const text =
      selections.find((selection): selection is TextSelection =>
        selection.is(TextSelection)
      ) ?? null;

    if (!text && selections.length > 0) {
      const hasRecoverable = selections.find(selection => {
        const selectionConstructor =
          selection.constructor as typeof BaseSelection;
        return selectionConstructor.recoverable;
      });
      if (!hasRecoverable) {
        // prevent focus to top-level content-editable element
        // if the browser focus to the top-level content-editable element,
        // when switching between tabs,
        // the browser will focus to the top-level content-editable element
        this.host.focus({ preventScroll: true });
      }
    }

    if (text === this._prevTextSelection) {
      return;
    }
    // wait for lit updated
    this._waitForSelectedBlocks(
      text ? [text.from.blockId, text.to?.blockId ?? text.from.blockId] : []
    )
      .then(() => {
        const id = text?.blockId;
        const path = id && this._computePath(id);

        if (active) {
          const eq =
            text && this._prevTextSelection && path
              ? text.equals(this._prevTextSelection.selection) &&
                path.join('') === this._prevTextSelection.path.join('')
              : false;

          if (eq) return;
        }

        this._prevTextSelection =
          text && path
            ? {
                selection: text,
                path,
              }
            : null;
        if (text) {
          this.rangeManager?.syncTextSelectionToRange(text);
        } else {
          this.rangeManager?.clear();
        }
      })
      .catch(console.error);
  };

  /**
   * Gives the blocks where the browser's selection begins and ends their
   * components, when they are light, and keeps the selection where it was.
   */
  private readonly _mountSelectionEnds = async () => {
    const selection = document.getSelection();
    if (!selection?.anchorNode || !selection.focusNode) return false;

    const lightEnd = (node: Node, offset: number) => {
      const block = getElement(node)?.closest(`[${LIGHT_BLOCK_ID_ATTR}]`);
      const id = block?.getAttribute(LIGHT_BLOCK_ID_ATTR);
      if (!block || !id || !this.host.contains(block)) return null;
      return { id, index: domPointToLightText(block, node, offset) };
    };
    const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
    const ends = [
      lightEnd(anchorNode, anchorOffset),
      lightEnd(focusNode, focusOffset),
    ] as const;
    if (!ends[0] && !ends[1]) return false;

    const mounted = ends.map(end => end && this.host.view.getBlock(end.id));
    for (const block of mounted) {
      await block?.updateComplete;
      // The inline editor starts after the first update.
      await block?.updateComplete;
    }

    const point = (
      end: (typeof ends)[number],
      node: Node,
      offset: number
    ): [Node, number] | null => {
      if (!end) return node.isConnected ? [node, offset] : null;
      if (end.index === null) return null;
      const range = this.rangeManager
        .queryInlineEditorByPath(end.id)
        ?.toDomRange({ index: end.index, length: 0 });
      return range ? [range.startContainer, range.startOffset] : null;
    };
    const anchor = point(ends[0], anchorNode, anchorOffset);
    const focus = point(ends[1], focusNode, focusOffset);
    if (!anchor || !focus) return false;
    selection.setBaseAndExtent(...anchor, ...focus);
    return true;
  };

  private readonly _getNativeSelectionBlockIds = () => {
    const selection = document.getSelection();
    return [selection?.anchorNode, selection?.focusNode].map(node =>
      node
        ? getElement(node)
            ?.closest(`[${BLOCK_ID_ATTR}]`)
            ?.getAttribute(BLOCK_ID_ATTR)
        : null
    );
  };

  /**
   * Waits until the given blocks are rendered.
   *
   * `host.updateComplete` visits every block of the document, which is too slow
   * to do for each typed character. It is only needed when the block tree itself
   * is about to change: a block is not mounted yet, or one of its ancestors has
   * an update pending that could mount, move or remove it.
   */
  private readonly _waitForSelectedBlocks = async (
    blockIds: (string | null | undefined)[]
  ) => {
    const waits: Promise<boolean>[] = [];
    let settled = blockIds.length > 0 && !this.host.isUpdatePending;

    for (const id of new Set(blockIds)) {
      const block = id ? this.host.view.getBlock(id) : null;
      const path = id && block?.isConnected ? this._computePath(id) : [];
      settled &&=
        path.length > 0 &&
        path
          .slice(0, -1)
          .every(
            ancestor =>
              this.host.view.getBlock(ancestor)?.isUpdatePending === false
          );
      if (!settled || !block) break;
      waits.push(block.updateComplete);
    }

    await (settled ? Promise.all(waits) : this.host.updateComplete);
  };

  private _prevTextSelection: {
    selection: TextSelection;
    path: string[];
  } | null = null;

  isComposing = false;

  get host() {
    return this.manager.std.host;
  }

  get rangeManager() {
    return this.host.range;
  }

  get selectionManager() {
    return this.host.selection;
  }

  constructor(public manager: RangeManager) {
    this.host.disposables.add(
      this.selectionManager.slots.changed.subscribe(this._onStdSelectionChanged)
    );

    this.host.disposables.addFromEvent(
      document,
      'selectionchange',
      throttle(() => {
        this._onNativeSelectionChanged().catch(console.error);
      }, 10)
    );

    // On a touch screen the caret can be there before the focus is, and until
    // then the selection is not the editor's.
    this.host.disposables.addFromEvent(this.host, 'focusin', () => {
      this._mountSelectionEnds().catch(console.error);
    });

    this.host.disposables.add(
      this.host.event.add('beforeInput', ctx => {
        const event = ctx.get('defaultState').event as InputEvent;
        this._onBeforeInput(event);
      })
    );

    this.host.disposables.addFromEvent(
      this.host,
      'compositionstart',
      this._onCompositionStart
    );
    this.host.disposables.addFromEvent(
      this.host,
      'compositionend',
      this._onCompositionEnd,
      {
        capture: true,
      }
    );
  }
}

function getElement(node: Node): Element | null {
  if (node instanceof Element) {
    return node;
  }
  return node.parentElement;
}
