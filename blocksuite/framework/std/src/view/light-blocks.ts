import { createIdentifier } from '@blocksuite/global/di';
import type { BlockModel, ExtensionType, Store } from '@blocksuite/store';
import { effect, untracked } from '@preact/signals-core';
import { noChange, nothing } from 'lit';
import { AsyncDirective, directive } from 'lit/async-directive.js';
import { type ChildPart, type PartInfo, PartType } from 'lit/directive.js';
import type { Observable, Subscription } from 'rxjs';

import { ConfigExtensionFactory } from '../extension/config.js';
import { LifeCycleWatcher } from '../extension/lifecycle-watcher.js';
import { ZERO_WIDTH_FOR_EMPTY_LINE } from '../inline/consts.js';
import type { BlockStdScope } from '../scope/std-scope.js';
import { TextSelection } from '../selection/text.js';
import type { BlockComponent } from './element/block-component.js';
import { BLOCK_ID_ATTR, LIGHT_BLOCK_ID_ATTR } from './element/consts.js';

/**
 * Light blocks keep long documents usable.
 *
 * A block component with its inline editor costs hundreds of kilobytes, so a
 * document of a few hundred pages does not fit in a phone browser's memory. With
 * `LightBlocksExtension` the blocks far from the screen are drawn as plain
 * markup instead: the same text and the same look, without components. Their
 * text stays in the page, so find, print and links work as usual.
 *
 * A light block becomes a component again (it is "mounted") when it comes near
 * the screen, when the selection reaches it, or when `std.view.getBlock` asks
 * for it. On a touch screen, coming near is not enough: the blocks there are
 * mounted when the selection or a tap is among them. Nothing reacts to a pointer
 * that hovers there, and each place passed would cost memory that a phone gives
 * back late. Without the extension every block is a component, as before.
 */
export interface LightRenderContext {
  std: BlockStdScope;
  /** The block's ancestors, the nearest last. */
  ancestors: BlockModel[];
  /** The light markup of the children, or null when one of them has none. */
  renderChildren(): HTMLElement[] | null;
}

/**
 * Draws a block without components. The element must carry
 * `data-light-block-id`. Returns null for a block that has to be a component.
 *
 * It makes elements, see `lightElement`, and not a template: a template leaves
 * several nodes of its own for each element, and here there are thousands.
 */
export type LightBlockRenderer<Model extends BlockModel = BlockModel> = (
  model: Model,
  context: LightRenderContext
) => HTMLElement | null;

/** An element with the attributes, the inline style and the content given. */
export function lightElement(
  tag: string,
  attributes: Record<string, string | undefined> = {},
  style: Record<string, string | number | null | undefined> = {},
  ...content: (Node | string)[]
): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined) element.setAttribute(name, value);
  }
  for (const [name, value] of Object.entries(style)) {
    if (value != null) element.style.setProperty(name, String(value));
  }
  element.append(...content);
  return element;
}

export const LightBlockRendererIdentifier =
  createIdentifier<LightBlockRenderer>('LightBlockRenderer');

export function LightBlockRendererExtension<Model extends BlockModel>(
  flavour: string,
  renderer: LightBlockRenderer<Model>
): ExtensionType {
  return {
    setup: di => {
      di.addImpl(
        LightBlockRendererIdentifier(flavour),
        () => renderer as unknown as LightBlockRenderer
      );
    },
  };
}

export type LightBlocksConfig = {
  /** Flavours whose children may be light. */
  parents: string[];
  /** With this many children or fewer, all of them are components. */
  threshold: number;
};

export const LightBlocksExtension =
  ConfigExtensionFactory<LightBlocksConfig>('light-blocks');

/** Blocks added at once that start as components; the rest start light. */
const FIRST_MOUNTED = 20;
/** Screens above and below the visible one where blocks are mounted. */
const NEAR = 1;
/** Screens away from which a block becomes light again. */
const FAR = 3;
/**
 * Blocks changed in one frame: mounted on the screen, mounted outside it, and
 * made light. Each frame with a change lays out the whole page, which takes
 * long in a long document, so a few large steps are better than many small.
 */
const MOUNT_VISIBLE = 12;
const MOUNT_NEAR = 8;
const UNMOUNT = 80;
/** How long a block that somebody asked for stays, in milliseconds. */
const KEEP_ASKED = 5000;

type LiveRenderer = () => unknown;

type BlockUpdated =
  Store['slots']['blockUpdated'] extends Observable<infer T> ? T : never;

class Slot {
  askedAt = -KEEP_ASKED;

  /** While its elements are being replaced. */
  committing = false;

  dirty = false;

  renderLive: LiveRenderer = () => nothing;

  /** Stops following which blocks are inside this one, while it is light. */
  unwatch: (() => void) | null = null;

  constructor(
    readonly model: BlockModel,
    readonly parent: BlockModel,
    readonly owner: LightBlockDirective,
    readonly part: ChildPart,
    public mounted: boolean
  ) {}

  /** The element on the page, or null for a block that is not shown. */
  get element(): HTMLElement | null {
    const element = this.part.startNode?.nextSibling;
    let node: Node | null | undefined = element;
    while (node && node !== this.part.endNode) {
      if (node instanceof HTMLElement) return node;
      node = node.nextSibling;
    }
    return null;
  }
}

class LightBlockDirective extends AsyncDirective {
  private _manager: LightBlocks | null = null;

  private _slot: Slot | null = null;

  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.CHILD) {
      throw new Error('A light block can only be a child');
    }
  }

  protected override disconnected() {
    if (this._slot) this._manager?.remove(this._slot);
  }

  protected override reconnected() {
    if (this._slot) this._manager?.restore(this._slot);
  }

  override render(
    _manager: LightBlocks,
    _model: BlockModel,
    _parent: BlockModel,
    _renderLive: LiveRenderer
  ): unknown {
    return nothing;
  }

  override update(
    part: ChildPart,
    [manager, model, parent, renderLive]: [
      LightBlocks,
      BlockModel,
      BlockModel,
      LiveRenderer,
    ]
  ) {
    const known = this._slot?.model === model && this._slot.parent === parent;
    if (!known) {
      if (this._slot) this._manager?.remove(this._slot);
      this._manager = manager;
      this._slot = manager.add(model, parent, this, part);
    }
    const slot = this._slot as Slot;
    slot.renderLive = renderLive;
    // Light markup follows the block's own updates, not its parent's.
    if (known && !slot.mounted && !slot.dirty) return noChange;
    return manager.render(slot);
  }
}

export const lightBlock = directive(LightBlockDirective);

export class LightBlocks extends LifeCycleWatcher {
  static override readonly key = 'lightBlocks';

  private _addedNow = 0;

  private readonly _changed = new Set<string>();

  private _frame = 0;

  private _lastTop = 0;

  /** Whether a mouse is in use, which needs components to hover over. */
  private _mouse = !matchMedia('(pointer: coarse)').matches;

  private _settling = false;

  private readonly _slots = new Map<string, Slot>();

  private _timer: ReturnType<typeof setTimeout> | null = null;

  private _subscriptions: Subscription[] = [];

  private _abort = new AbortController();

  private get _config() {
    return this.std.getOptional(LightBlocksExtension.identifier);
  }

  private _renderLight(
    model: BlockModel,
    ancestors: BlockModel[]
  ): HTMLElement | null {
    if (this.std.store.getBlock(model.id)?.blockViewType !== 'display') {
      return null;
    }
    const renderer = this.std.getOptional(
      LightBlockRendererIdentifier(model.flavour)
    );
    if (!renderer) return null;
    return renderer(model, {
      std: this.std,
      ancestors,
      renderChildren: () => {
        const children: HTMLElement[] = [];
        for (const child of model.children) {
          const light = this._renderLight(child, [...ancestors, model]);
          if (!light) return null;
          children.push(light);
        }
        return children;
      },
    });
  }

  private _isLong(parent: BlockModel) {
    return parent.children.length > (this._config?.threshold ?? Infinity);
  }

  /** The block's light markup, where it is a direct child of a long parent. */
  elementOf(id: string): HTMLElement | null {
    const slot = this._slots.get(id);
    return slot && !slot.mounted ? slot.element : null;
  }

  /** The slot of the block, or of the ancestor that is drawn with it. */
  private _slotOf(id: string): Slot | null {
    const slot = this._slots.get(id);
    if (slot) return slot;
    // Up through the page: asking a model for its parent searches the document.
    let element = this.std.view.getElement(id)?.parentElement;
    while (element) {
      const parent = blockIdOf(element);
      const slot = parent && this._slots.get(parent);
      if (slot) return slot;
      element = element.parentElement;
    }
    return null;
  }

  private readonly _onBlockUpdated = (payload: BlockUpdated) => {
    if (payload.type !== 'update') this.schedule();
    const id = payload.type === 'delete' ? payload.parent : payload.id;
    // A component follows its model itself.
    if (!this.std.view.peekBlock(id)) this._markChanged(id);
  };

  private _markChanged(id: string) {
    if (this._changed.size === 0) queueMicrotask(this._refresh);
    this._changed.add(id);
  }

  /** The store tells of changed blocks, but not of those moved in or out. */
  private _watchChildren(slot: Slot) {
    slot.unwatch?.();
    let first = true;
    const read = (model: BlockModel) => model.children.forEach(read);
    slot.unwatch = effect(() => {
      read(slot.model);
      if (!first) untracked(() => this._markChanged(slot.model.id));
      first = false;
    });
  }

  private readonly _refresh = () => {
    const changed = new Set(this._changed);
    this._changed.clear();
    const dirty = (slot: Slot) => {
      slot.dirty = true;
      this._commit(slot);
    };

    for (const id of changed) {
      const slot = this._slots.get(id);
      if (!slot) continue;
      changed.delete(id);
      if (!slot.mounted) dirty(slot);
    }
    if (changed.size === 0) return;

    // The others are inside a light block, or not on the page yet.
    const holds = (model: BlockModel): boolean =>
      model.children.some(child => changed.has(child.id) || holds(child));
    for (const slot of this._slots.values()) {
      if (!slot.mounted && holds(slot.model)) dirty(slot);
    }
  };

  private _commit(slot: Slot) {
    if (!slot.owner.isConnected || slot.committing) return;
    slot.committing = true;
    try {
      slot.owner.setValue(this.render(slot));
    } finally {
      slot.committing = false;
    }
  }

  private _setMounted(slot: Slot, mounted: boolean) {
    if (slot.mounted === mounted || !slot.owner.isConnected) return;
    // A component on its way out can still ask for its own block.
    if (slot.committing) return;
    const { element } = slot;
    const components =
      element && !mounted
        ? [element, ...element.querySelectorAll(`[${BLOCK_ID_ATTR}]`)]
        : [];
    slot.mounted = mounted;
    this._commit(slot);

    // The view knows a component until its block is deleted. Those taken away
    // here must be forgotten, or they stay in memory and hide the light markup.
    const { view } = this.std;
    for (const component of components) {
      const known = view.peekBlock(blockIdOf(component) ?? '');
      if (known === component && !known.isConnected) view.deleteBlock(known);
    }
  }

  /** Blocks that must stay components wherever they are. */
  private _pinned(): Set<Slot> {
    const ids: string[] = [];
    // Selecting whole blocks can name all of them; those need no component.
    for (const selection of this.std.selection.value.slice(0, 50)) {
      ids.push(selection.blockId);
      if (selection.is(TextSelection) && selection.to) {
        ids.push(selection.to.blockId);
      }
    }
    const native = document.getSelection();
    for (const node of [
      native?.anchorNode,
      native?.focusNode,
      document.activeElement,
    ]) {
      const element = node instanceof Element ? node : node?.parentElement;
      const block = element?.closest(ANY_BLOCK);
      const id = block && blockIdOf(block);
      if (id) ids.push(id);
    }

    const pinned = new Set<Slot>();
    for (const id of new Set(ids)) {
      const slot = this._slotOf(id);
      if (!slot) continue;
      // The neighbours too: the arrow keys and Backspace go to them.
      const siblings = slot.parent.children;
      const index = siblings.indexOf(slot.model);
      for (const model of siblings.slice(Math.max(index - 2, 0), index + 3)) {
        const near = this._slots.get(model.id);
        if (near) pinned.add(near);
      }
    }
    return pinned;
  }

  /**
   * Whether the browser's selection begins or ends in the block. Replacing its
   * text would lose the caret that a tap just placed; `RangeBinding` mounts
   * such a block and puts the caret back.
   */
  private _holdsNativeSelection({ element }: Slot) {
    const native = document.getSelection();
    return (
      !!element &&
      (element.contains(native?.anchorNode ?? null) ||
        element.contains(native?.focusNode ?? null))
    );
  }

  /** The slots whose elements reach into the given part of the window. */
  private _between(slots: Slot[], top: number, bottom: number) {
    const rects = new Map<Slot, DOMRect>();
    const rectAt = (index: number) => {
      const element = slots[index].element;
      return element && element.getClientRects().length > 0
        ? element.getBoundingClientRect()
        : null;
    };

    let low = 0;
    let high = slots.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      // A block under a folded heading has no place; ask the next that has.
      let shown = middle;
      let rect = rectAt(shown);
      while (!rect && shown + 1 < high) rect = rectAt(++shown);
      if (rect && rect.bottom <= top) low = shown + 1;
      else high = middle;
    }
    for (let i = low; i < slots.length; i++) {
      const rect = rectAt(i);
      if (!rect) continue;
      if (rect.top >= bottom) break;
      rects.set(slots[i], rect);
    }
    return rects;
  }

  private readonly _work = () => {
    this._frame = 0;
    if (this._settling || this._slots.size === 0) return;
    // The browser's own find bar has the focus while it is open, and marks
    // its hit in the text nodes: replacing them would lose the mark.
    if (!document.hasFocus()) return;

    const height = window.innerHeight;
    const { top } = this.std.host.getBoundingClientRect();
    const moved = Math.abs(top - this._lastTop);
    this._lastTop = top;
    if (moved > height) {
      // Passing by. What is passed stays readable; wait for the place to stay.
      this._later(80);
      return;
    }

    const pinned = this._pinned();
    const visible: Slot[] = [];
    const near: Slot[] = [];
    const parents = new Set<BlockModel>();
    const close = new Set<Slot>();
    let anchor: Slot | null = null;
    for (const slot of this._slots.values()) {
      parents.add(slot.parent);
    }
    for (const parent of parents) {
      const slots = parent.children.flatMap(
        child => this._slots.get(child.id) ?? []
      );
      const rects = this._between(
        slots,
        -NEAR * height,
        height + NEAR * height
      );
      for (const [slot, rect] of rects) {
        close.add(slot);
        const onScreen = rect.bottom > 0 && rect.top < height;
        if (onScreen) anchor ??= slot;
        if (!slot.mounted) (onScreen ? visible : near).push(slot);
      }
    }

    const inUse = this._mouse || [...pinned].some(slot => close.has(slot));
    if (!inUse) {
      visible.length = 0;
      near.length = 0;
    }
    const mount = [
      ...[...pinned].filter(slot => !slot.mounted),
      ...visible.slice(0, MOUNT_VISIBLE),
      ...(visible.length === 0 ? near.slice(0, MOUNT_NEAR) : []),
    ].filter(slot => !this._holdsNativeSelection(slot));

    const now = performance.now();
    const unmount: Slot[] = [];
    for (const slot of this._slots.values()) {
      if (unmount.length === UNMOUNT) break;
      if (
        !slot.mounted ||
        close.has(slot) ||
        pinned.has(slot) ||
        now - slot.askedAt < KEEP_ASKED ||
        !this._isLong(slot.parent)
      ) {
        continue;
      }
      const rect = slot.element?.getBoundingClientRect();
      if (
        rect &&
        rect.bottom > -FAR * height &&
        rect.top < height + FAR * height
      ) {
        continue;
      }
      if (this._canBeLight(slot)) unmount.push(slot);
    }
    if (mount.length === 0 && unmount.length === 0) return;

    this._settling = true;
    this._swap(mount, unmount, anchor)
      .catch(console.error)
      .finally(() => {
        this._settling = false;
        this.schedule();
      });
  };

  private _canBeLight(slot: Slot) {
    const component = slot.element as Partial<BlockComponent> | null;
    if (component?.keepMounted) return false;
    // Trying is the only way to know, and the result is used right after.
    return this._renderLight(slot.model, [slot.parent]) !== null;
  }

  private async _swap(mount: Slot[], unmount: Slot[], anchor: Slot | null) {
    // Light and mounted blocks are meant to be equally high. Where they are
    // not, the text on the screen must still not move. Browsers with scroll
    // anchoring see to that themselves; Safari does not have it.
    const before = CSS.supports('overflow-anchor', 'auto')
      ? undefined
      : anchor?.element?.getBoundingClientRect().top;

    mount.forEach(slot => this._setMounted(slot, true));
    unmount.forEach(slot => this._setMounted(slot, false));
    await Promise.all(
      mount.map(async slot => {
        const block = slot.element as BlockComponent | null;
        await block?.updateComplete;
        // The inline editor starts after the first update.
        await block?.updateComplete;
      })
    );

    const after = anchor?.element?.getBoundingClientRect().top;
    if (before === undefined || after === undefined) return;
    if (Math.abs(after - before) < 1) return;
    scrollerOf(this.std.host).scrollTop += after - before;
  }

  private _later(ms: number) {
    if (this._timer !== null) clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this._timer = null;
      this.schedule();
    }, ms);
  }

  /** Looks at which blocks should be components, in the next frame. */
  readonly schedule = () => {
    if (this._frame === 0 && this._slots.size > 0) {
      this._frame = requestAnimationFrame(this._work);
    }
  };

  /** Whether children of this block may be light. */
  handles(parent: BlockModel) {
    return !!this._config?.parents.includes(parent.flavour);
  }

  add(
    model: BlockModel,
    parent: BlockModel,
    owner: LightBlockDirective,
    part: ChildPart
  ): Slot {
    if (this._addedNow++ === 0) {
      setTimeout(() => {
        this._addedNow = 0;
      });
    }
    const mounted = !this._isLong(parent) || this._addedNow <= FIRST_MOUNTED;
    const slot = new Slot(model, parent, owner, part, mounted);
    this._slots.set(model.id, slot);
    this.schedule();
    return slot;
  }

  remove(slot: Slot) {
    slot.unwatch?.();
    slot.unwatch = null;
    if (this._slots.get(slot.model.id) === slot) {
      this._slots.delete(slot.model.id);
    }
  }

  restore(slot: Slot) {
    this._slots.set(slot.model.id, slot);
    slot.dirty = true;
    this._commit(slot);
    this.schedule();
  }

  render(slot: Slot): unknown {
    slot.dirty = false;
    if (!slot.mounted) {
      // Whoever renders the parent need not follow what is read here.
      const light = untracked(() =>
        this._renderLight(slot.model, [slot.parent])
      );
      if (light) {
        this._watchChildren(slot);
        return light;
      }
      slot.mounted = true;
    }
    slot.unwatch?.();
    slot.unwatch = null;
    return slot.renderLive();
  }

  /**
   * Makes the block a component now, if it is light. The component is in the
   * page when this returns; its content comes with its `updateComplete`.
   */
  mount(id: string) {
    const slot = this._slotOf(id);
    if (!slot || slot.mounted) return;

    const around: string[] = [];
    let element = this.std.view.getElement(id)?.parentElement;
    while (slot.model.id !== id && element) {
      const ancestor = blockIdOf(element);
      if (ancestor) around.unshift(ancestor);
      if (ancestor === slot.model.id) break;
      element = element.parentElement;
    }

    slot.askedAt = performance.now();
    this._setMounted(slot, true);
    this.schedule();

    // A block inside it is there when each block around it has rendered.
    for (const ancestor of around) {
      const block = this.std.view.peekBlock(ancestor);
      if (block?.isUpdatePending) {
        (block as unknown as { performUpdate(): void }).performUpdate();
      }
    }
  }

  /**
   * A click on something other than text to write in, such as a checkbox or a
   * table's cell, reaches nobody in light markup. It is given to what takes
   * the place of the markup.
   */
  private readonly _onClick = async (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    const light = target?.closest(`[${LIGHT_BLOCK_ID_ATTR}]`);
    const id = light && blockIdOf(light);
    if (!target || !id || target.closest('a')) return;
    const inText = !!target.closest(`[${LIGHT_TEXT_ATTR}]`);
    if (
      inText &&
      ((target as HTMLElement).isContentEditable || this.std.store.readonly)
    )
      return;

    event.stopPropagation();
    const block = this.std.view.getBlock(id);
    await block?.updateComplete;
    // The inline editor starts after the first update.
    await block?.updateComplete;
    const { clientX, clientY } = event;
    const now = document.elementFromPoint(clientX, clientY);
    if (!now || !block?.contains(now)) return;
    if (!inText) {
      now.dispatchEvent(new MouseEvent('click', event));
      return;
    }
    const caret = document.caretRangeFromPoint?.(clientX, clientY);
    if (!caret) return;
    now
      .closest<HTMLElement>('[contenteditable="true"]')
      ?.focus({ preventScroll: true });
    document.getSelection()?.collapse(caret.startContainer, caret.startOffset);
  };

  override mounted() {
    if (!this._config) return;
    this._abort = new AbortController();
    const { signal } = this._abort;
    const options = { capture: true, passive: true, signal };
    // Capturing, so that it hears whichever element scrolls.
    window.addEventListener('scroll', this.schedule, options);
    window.addEventListener('resize', this.schedule, options);
    window.addEventListener('focus', this.schedule, options);
    document.addEventListener('selectionchange', this.schedule, options);
    window.addEventListener(
      'pointermove',
      ({ pointerType }) => {
        const mouse = pointerType === 'mouse';
        if (mouse === this._mouse) return;
        this._mouse = mouse;
        this.schedule();
      },
      options
    );
    this.std.host.addEventListener('click', this._onClick, {
      capture: true,
      signal,
    });
    this.std.host.addEventListener(
      'beforeinput',
      event => {
        // Nothing listens to input in light text; it must not change alone.
        const node = document.getSelection()?.focusNode;
        const element = node instanceof Element ? node : node?.parentElement;
        if (element?.closest(`[${LIGHT_BLOCK_ID_ATTR}]`)) {
          event.preventDefault();
        }
      },
      { capture: true, signal }
    );
    this._subscriptions = [
      this.std.store.slots.blockUpdated.subscribe(this._onBlockUpdated),
      this.std.selection.slots.changed.subscribe(this.schedule),
    ];
  }

  override unmounted() {
    this._abort.abort();
    this._subscriptions.forEach(subscription => subscription.unsubscribe());
    cancelAnimationFrame(this._frame);
    if (this._timer !== null) clearTimeout(this._timer);
    for (const slot of this._slots.values()) slot.unwatch?.();
    this._slots.clear();
  }
}

const ANY_BLOCK = `[${BLOCK_ID_ATTR}],[${LIGHT_BLOCK_ID_ATTR}]`;

function blockIdOf(element: Element): string | null {
  return (
    element.getAttribute(BLOCK_ID_ATTR) ??
    element.getAttribute(LIGHT_BLOCK_ID_ATTR)
  );
}

function scrollerOf(host: HTMLElement): Element {
  let element = host.parentElement;
  while (element && element !== document.body) {
    const { overflowY } = getComputedStyle(element);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      element.scrollHeight > element.clientHeight + 1
    ) {
      return element;
    }
    element = element.parentElement;
  }
  return document.scrollingElement ?? document.documentElement;
}

/** On the element that holds a light block's own text. */
export const LIGHT_TEXT_ATTR = 'data-light-text';
/** On each line of it, with the line's length. */
export const LIGHT_LINE_ATTR = 'data-light-line';

function linesOf(block: Element) {
  const text = block.querySelector(`[${LIGHT_TEXT_ATTR}]`);
  const owner = text?.closest(`[${LIGHT_BLOCK_ID_ATTR}]`);
  if (!text || owner !== block) return [];
  return Array.from(text.querySelectorAll(`[${LIGHT_LINE_ATTR}]`));
}

const textNodes = (line: Element) => {
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
};

/** Where a place in the block's text is in its light markup. */
export function lightTextToDomPoint(
  block: Element,
  index: number
): [Text, number] | null {
  let rest = index;
  for (const line of linesOf(block)) {
    const length = Number(line.getAttribute(LIGHT_LINE_ATTR));
    if (rest > length) {
      rest -= length + 1;
      continue;
    }
    for (const node of textNodes(line)) {
      if (length === 0) return [node, 0];
      if (rest <= node.length) return [node, rest];
      rest -= node.length;
    }
  }
  return null;
}

/** Which place in the block's text a point in its light markup is. */
export function domPointToLightText(
  block: Element,
  node: Node,
  offset: number
): number | null {
  const point = document.createRange();
  point.setStart(node, offset);
  let index = 0;
  const lines = linesOf(block);
  if (lines.length === 0) return null;
  for (const line of lines) {
    const length = Number(line.getAttribute(LIGHT_LINE_ATTR));
    if (length > 0) {
      for (const text of textNodes(line)) {
        if (text === node) return index + offset;
        // Before this text: the point is where the text begins.
        if (point.comparePoint(text, 0) >= 0) return index;
        index += text.length;
      }
    } else if (point.comparePoint(line, 0) >= 0 || line.contains(node)) {
      return index;
    }
    index += 1;
  }
  return index - 1;
}

export { ZERO_WIDTH_FOR_EMPTY_LINE as LIGHT_EMPTY_LINE };
