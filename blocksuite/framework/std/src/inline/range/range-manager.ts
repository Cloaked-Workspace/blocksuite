import type { BlockModel } from '@blocksuite/store';

import { LifeCycleWatcher } from '../../extension/index.js';
import { TextSelection } from '../../selection/index.js';
import type { BlockComponent } from '../../view/element/block-component.js';
import {
  BLOCK_ID_ATTR,
  LIGHT_BLOCK_ID_ATTR,
  lightTextToDomPoint,
} from '../../view/index.js';
import { INLINE_ROOT_ATTR } from '../consts.js';
import type { InlineRootElement } from '../inline-editor.js';
import { RANGE_QUERY_EXCLUDE_ATTR, RANGE_SYNC_EXCLUDE_ATTR } from './consts.js';
import { RangeBinding } from './range-binding.js';

/**
 * CRUD for Range and TextSelection
 */
export class RangeManager extends LifeCycleWatcher {
  static override readonly key = 'rangeManager';

  binding: RangeBinding | null = null;

  get value() {
    const selection = document.getSelection();
    if (!selection) {
      return;
    }
    if (selection.rangeCount === 0) return null;
    return selection.getRangeAt(0);
  }

  private _isRangeSyncExcluded(el: Element) {
    return !!el.closest(`[${RANGE_SYNC_EXCLUDE_ATTR}="true"]`);
  }

  clear() {
    const selection = document.getSelection();
    if (!selection) return;
    selection.removeAllRanges();

    if (document.activeElement === this.std.host) {
      return;
    }

    const topContenteditableElement = this.std.host.querySelector(
      '[contenteditable="true"]'
    );
    if (
      topContenteditableElement instanceof HTMLElement &&
      topContenteditableElement.contains(document.activeElement)
    ) {
      topContenteditableElement.blur();
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  getClosestBlock(node: Node) {
    const el = node instanceof Element ? node : node.parentElement;
    if (!el) return null;
    const block = el.closest<BlockComponent>(`[${BLOCK_ID_ATTR}]`);
    if (!block) return null;
    if (this._isRangeSyncExcluded(block)) return null;
    return block;
  }

  getClosestInlineEditor(node: Node) {
    const el = node instanceof Element ? node : node.parentElement;
    if (!el) return null;
    const inlineRoot = el.closest<InlineRootElement>(`[${INLINE_ROOT_ATTR}]`);
    if (!inlineRoot) return null;

    if (this._isRangeSyncExcluded(inlineRoot)) return null;

    return inlineRoot.inlineEditor;
  }

  /**
   * The elements of the selected blocks, components and light markup alike. See
   * `getSelectedBlockComponentsByRange` for the modes.
   */
  private _getSelectedElementsByRange(
    range: Range,
    options: {
      match?: (el: HTMLElement) => boolean;
      mode?: 'all' | 'flat' | 'highest';
    }
  ): HTMLElement[] {
    const { mode = 'all', match = () => true } = options;

    const exclude = `:not([${RANGE_QUERY_EXCLUDE_ATTR}="true"])`;
    let result = Array.from<HTMLElement>(
      this.std.host.querySelectorAll(
        `[${BLOCK_ID_ATTR}]${exclude},[${LIGHT_BLOCK_ID_ATTR}]${exclude}`
      )
    ).filter(el => range.intersectsNode(el) && match(el));

    if (result.length === 0) {
      return [];
    }

    const { startContainer } = range;
    const start =
      startContainer instanceof Element
        ? startContainer
        : startContainer.parentElement;
    const firstElement = start?.closest<HTMLElement>(
      `[${BLOCK_ID_ATTR}],[${LIGHT_BLOCK_ID_ATTR}]`
    );
    if (!firstElement || this._isRangeSyncExcluded(firstElement)) return [];
    const firstElementIndex = result.indexOf(firstElement);
    if (firstElementIndex === -1) return [];

    if (mode === 'flat') {
      result = result.slice(firstElementIndex);
    } else if (mode === 'highest') {
      result = result.slice(firstElementIndex);
      let parent = result[0];
      result = result.filter((node, index) => {
        if (index === 0) return true;
        if (
          parent.compareDocumentPosition(node) &
          Node.DOCUMENT_POSITION_CONTAINED_BY
        ) {
          return false;
        } else {
          parent = node;
          return true;
        }
      });
    }

    return result;
  }

  private _modelOf(element: HTMLElement): BlockModel | null {
    const id =
      element.getAttribute(BLOCK_ID_ATTR) ??
      element.getAttribute(LIGHT_BLOCK_ID_ATTR);
    return (id && this.std.store.getBlock(id)?.model) || null;
  }

  /**
   * The models of the selected blocks, in the order of the document. The same
   * blocks as `getSelectedBlockComponentsByRange`, but without making a
   * component of each, which is slow over many pages.
   */
  getSelectedModelsByRange(
    range: Range,
    options: {
      match?: (model: BlockModel) => boolean;
      mode?: 'all' | 'flat' | 'highest';
    } = {}
  ): BlockModel[] {
    const { mode, match = () => true } = options;
    return this._getSelectedElementsByRange(range, {
      mode,
      match: el => {
        const model = this._modelOf(el);
        return !!model && match(model);
      },
    }).flatMap(el => this._modelOf(el) ?? []);
  }

  /**
   * @example
   * aaa
   *   b[bb
   *     ccc
   * ddd
   *   ee]e
   *
   * all mode: [aaa, bbb, ccc, ddd, eee]
   * flat mode: [bbb, ccc, ddd, eee]
   * highest mode: [bbb, ddd]
   *
   * match function will be evaluated before filtering using mode
   */
  getSelectedBlockComponentsByRange(
    range: Range,
    options: {
      match?: (el: BlockComponent) => boolean;
      mode?: 'all' | 'flat' | 'highest';
    } = {}
  ): BlockComponent[] {
    // Asking for the component of a light block mounts it.
    for (const el of this._getSelectedElementsByRange(range, {})) {
      const id = el.getAttribute(LIGHT_BLOCK_ID_ATTR);
      if (id) this.std.view.getBlock(id);
    }
    const { mode, match = () => true } = options;
    return this._getSelectedElementsByRange(range, {
      mode,
      match: el => match(el as BlockComponent),
    }) as BlockComponent[];
  }

  override mounted() {
    this.binding = new RangeBinding(this);
  }

  queryInlineEditorByPath(path: string) {
    const block = this.std.host.view.peekBlock(path);
    if (!block) return null;

    const inlineRoot = block.querySelector<InlineRootElement>(
      `[${INLINE_ROOT_ATTR}]`
    );
    if (!inlineRoot) return null;

    if (this._isRangeSyncExcluded(inlineRoot)) return null;

    return inlineRoot.inlineEditor;
  }

  rangeToTextSelection(range: Range, reverse = false): TextSelection | null {
    const { startContainer, endContainer } = range;

    const startBlock = this.getClosestBlock(startContainer);
    const endBlock = this.getClosestBlock(endContainer);
    if (!startBlock || !endBlock) {
      return null;
    }

    const startInlineEditor = this.getClosestInlineEditor(startContainer);
    const endInlineEditor = this.getClosestInlineEditor(endContainer);
    if (!startInlineEditor || !endInlineEditor) {
      return null;
    }

    const startInlineRange = startInlineEditor.toInlineRange(range);
    const endInlineRange = endInlineEditor.toInlineRange(range);
    if (!startInlineRange || !endInlineRange) {
      return null;
    }

    return this.std.host.selection.create(TextSelection, {
      from: {
        blockId: startBlock.blockId,
        index: startInlineRange.index,
        length: startInlineRange.length,
      },
      to:
        startBlock === endBlock
          ? null
          : {
              blockId: endBlock.blockId,
              index: endInlineRange.index,
              length: endInlineRange.length,
            },
      reverse,
    });
  }

  set(range: Range) {
    const selection = document.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
  }

  syncRangeToTextSelection(range: Range, isRangeReversed: boolean) {
    const selectionManager = this.std.host.selection;

    if (!range) {
      selectionManager.clear(['text']);
      return;
    }

    const textSelection = this.rangeToTextSelection(range, isRangeReversed);
    if (textSelection) {
      selectionManager.setGroup('note', [textSelection]);
    } else {
      selectionManager.clear(['text']);
    }
  }

  syncTextSelectionToRange(selection: TextSelection) {
    const range = this.textSelectionToRange(selection);
    if (range) {
      this.set(range);
    } else {
      this.clear();
    }
  }

  private _restoring = false;

  /**
   * Puts a text selection over several blocks back on the page after some of
   * them have rendered. Once, however many of them ask.
   */
  restoreSelection() {
    if (this._restoring) return;
    this._restoring = true;
    queueMicrotask(() => {
      this._restoring = false;
      const selection = this.std.selection.find(TextSelection);
      if (!selection?.to) return;
      const range = this.textSelectionToRange(selection);
      const current = this.value;
      if (
        !range ||
        (current?.compareBoundaryPoints(Range.START_TO_START, range) === 0 &&
          current.compareBoundaryPoints(Range.END_TO_END, range) === 0)
      ) {
        return;
      }
      this.set(range);
    });
  }

  /** A part of a block's text, whether or not the block is a component now. */
  private _rangeInBlock({
    blockId,
    index,
    length,
  }: TextSelection['from']): Range | null {
    if (this.std.view.peekBlock(blockId)) {
      const editor = this.queryInlineEditorByPath(blockId);
      return editor?.toDomRange({ index, length }) ?? null;
    }

    const block = this.std.view.getElement(blockId);
    if (!block) return null;
    const start = lightTextToDomPoint(block, index);
    const end = lightTextToDomPoint(block, index + length);
    if (!start || !end) return null;
    const range = document.createRange();
    range.setStart(...start);
    range.setEnd(...end);
    return range;
  }

  textSelectionToRange(selection: TextSelection): Range | null {
    const { from, to } = selection;

    const fromRange = this._rangeInBlock(from);
    if (!fromRange) return null;

    if (selection.isInSameBlock()) return fromRange;

    if (!to) return null;
    const toRange = this._rangeInBlock(to);
    if (!toRange) return null;

    const range = document.createRange();
    const startContainer = fromRange.startContainer;
    const startOffset = fromRange.startOffset;
    const endContainer = toRange.endContainer;
    const endOffset = toRange.endOffset;
    range.setStart(startContainer, startOffset);
    range.setEnd(endContainer, endOffset);

    return range;
  }
}
