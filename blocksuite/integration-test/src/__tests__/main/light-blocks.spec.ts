import {
  formatBlockCommand,
  formatTextCommand,
} from '@blocksuite/affine-inline-preset';
import type { ParagraphType } from '@blocksuite/affine-model';
import {
  getBlockSelectionsCommand,
  getTextSelectionCommand,
} from '@blocksuite/affine-shared/commands';
import {
  type BlockComponent,
  BlockSelection,
  LightBlocksExtension,
  TextSelection,
} from '@blocksuite/std';
import { Text } from '@blocksuite/store';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import { wait } from '../utils/common.js';
import { addNote } from '../utils/edgeless.js';
import { setupEditor } from '../utils/setup.js';

const COUNT = 200;
const LIGHT = 'data-light-block-id';

let noteId: string;
let ids: string[];
let app: HTMLElement;

const view = () => editor.host!.view;
const note = () => doc.getBlock(noteId)!.model;
const element = (id: string) => view().getElement(id)!;
const isLight = (id: string) => element(id).hasAttribute(LIGHT);
const live = () => ids.filter(id => view().peekBlock(id));
const shown = (block: Element) =>
  block
    .querySelector('[data-light-text], rich-text .inline-editor')!
    .textContent!.replace(/[\u200b\u200c\ufeff\n]/g, '')
    .trim();

/** Waits until the editor has stopped changing which blocks are components. */
const settled = async () => {
  let before = '';
  await vi.waitFor(async () => {
    const now = live().join();
    const same = now === before;
    before = now;
    await wait(200);
    if (!same) throw new Error('still changing');
  }, 10_000);
};

const goTo = async (id: string) => {
  element(id).scrollIntoView({ block: 'center', behavior: 'instant' });
  await settled();
};

function selectText(from: string, index: number, to: string, end: number) {
  const { selection } = editor.host!;
  const length = doc.getBlock(from)!.model.text!.length - index;
  selection.setGroup('note', [
    selection.create(TextSelection, {
      from: { blockId: from, index, length },
      to: { blockId: to, index: 0, length: end },
    }),
  ]);
}

const boldLength = () =>
  note()
    .children.flatMap(child => child.text?.toDelta() ?? [])
    .filter(delta => (delta.attributes as { bold?: boolean })?.bold)
    .reduce((sum, delta) => sum + delta.insert.length, 0);

beforeEach(async () => {
  const cleanup = await setupEditor('page', [
    LightBlocksExtension({ parents: ['affine:note'], threshold: 50 }),
  ]);
  noteId = addNote(doc);
  doc.deleteBlock(note().children[0]);
  ids = Array.from({ length: COUNT }, (_, i) =>
    doc.addBlock(
      i % 10 === 4 ? 'affine:list' : 'affine:paragraph',
      {
        type: i % 10 === 0 ? 'h2' : i % 10 === 4 ? 'bulleted' : 'text',
        text: new Text(`Block ${i} has some words`),
      },
      noteId
    )
  );
  doc.resetHistory();
  app = editor.parentElement!;
  app.style.height = '700px';
  // Nothing is changed while the window is without focus.
  window.focus();
  await settled();
  return cleanup;
});

describe('light blocks', () => {
  test('a long document has few components and all of its text', () => {
    expect(live().length).toBeGreaterThan(5);
    expect(live().length).toBeLessThan(COUNT / 2);
    expect(isLight(ids[COUNT - 1])).toBe(true);
    ids.forEach((id, i) =>
      expect(shown(element(id))).toBe(`Block ${i} has some words`)
    );
    for (const id of [ids[0], ids[190]]) {
      const heading = element(id).querySelector('[role="heading"]');
      expect(heading?.getAttribute('aria-level')).toBe('2');
    }
  });

  test('a short document has only components', async () => {
    ids.slice(40).forEach(id => doc.deleteBlock(doc.getBlock(id)!.model));
    ids = ids.slice(0, 40);
    await settled();
    ids.forEach(id => view().getBlock(id));
    expect(live()).toHaveLength(40);
  });

  test('blocks follow the screen, and are forgotten when they leave', async () => {
    const first = view().peekBlock(ids[0])!;
    expect(first).toBeTruthy();

    await goTo(ids[150]);
    expect(isLight(ids[150])).toBe(false);
    expect(isLight(ids[0])).toBe(true);
    expect(view().peekBlock(ids[0])).toBeNull();
    expect(view().views).not.toContain(first);
    expect(live().length).toBeLessThan(COUNT / 2);
  });

  test('a block is as high light as it is live', async () => {
    const types: ParagraphType[] = ['h1', 'h3', 'h6', 'quote', 'text'];
    const wanted = types.map((type, i) => {
      const { model } = doc.getBlock(ids[150 + i])!;
      if (model.flavour === 'affine:paragraph')
        doc.updateBlock(model, { type });
      return ids[150 + i];
    });
    await settled();
    const height = (id: string) => element(id).getBoundingClientRect().height;
    expect(wanted.every(isLight)).toBe(true);
    const light = wanted.map(height);

    await goTo(ids[152]);
    expect(wanted.some(isLight)).toBe(false);
    wanted.forEach((id, i) =>
      expect(Math.abs(height(id) - light[i])).toBeLessThan(0.5)
    );
  });

  test('getBlock gives a light block its component at once', async () => {
    const id = ids[180];
    expect(isLight(id)).toBe(true);
    const block = view().getBlock(id) as BlockComponent;
    expect(block.isConnected).toBe(true);
    expect(block.model.id).toBe(id);
    await block.updateComplete;
    await wait();
    expect(shown(block)).toBe('Block 180 has some words');
  });

  test('a light block shows what others change in it', async () => {
    const [a, b, c] = [ids[180], ids[181], ids[182]];
    doc.getBlock(a)!.model.text!.insert('New ', 0);
    doc.updateBlock(doc.getBlock(b)!.model, { type: 'h3' });
    await wait();
    expect(shown(element(a))).toBe('New Block 180 has some words');
    expect(element(b).querySelector('[aria-level="3"]')).not.toBeNull();

    const model = (id: string) => doc.getBlock(id)!.model;
    doc.moveBlocks([model(c)], model(b));
    await wait();
    expect(element(b).contains(element(c))).toBe(true);
    doc.moveBlocks([model(c)], note(), model(ids[183]));
    await wait();
    expect(element(b).contains(element(c))).toBe(false);
    expect([a, b].every(isLight)).toBe(true);

    doc.deleteBlock(model(a));
    await wait();
    expect(view().getElement(a)).toBeNull();
  });

  test('formatting and undo reach light blocks without components', async () => {
    await userEvent.click(element(ids[1]).querySelector('v-text')!);
    const before = live().length;
    selectText(ids[1], 6, ids[190], 5);
    await wait();
    const length = document.getSelection()!.toString().length;
    expect(length).toBeGreaterThan(188 * 20);

    doc.captureSync();
    editor
      .host!.command.chain()
      .pipe(getTextSelectionCommand)
      .pipe(formatTextCommand, { styles: { bold: true } })
      .run();
    await wait(50);
    expect(boldLength()).toBeGreaterThan(188 * 20);
    expect(live().length).toBeLessThan(before + 30);
    const strong = element(ids[100]).querySelector('[data-light-text] span');
    expect(Number(getComputedStyle(strong!).fontWeight)).toBeGreaterThan(500);

    doc.undo();
    await wait(50);
    expect(boldLength()).toBe(0);
    expect(document.getSelection()!.toString()).toHaveLength(length);
    const { from, to } = editor.host!.selection.find(TextSelection)!;
    expect([from.blockId, to?.blockId]).toEqual([ids[1], ids[190]]);
  });

  test('all blocks can be selected and formatted', async () => {
    const { selection, command } = editor.host!;
    selection.setGroup(
      'note',
      ids.map(blockId => selection.create(BlockSelection, { blockId }))
    );
    await wait();
    command
      .chain()
      .pipe(getBlockSelectionsCommand)
      .pipe(formatBlockCommand, { styles: { bold: true } })
      .run();
    await wait();
    expect(boldLength()).toBe(
      note().children.reduce((sum, child) => sum + child.text!.length, 0)
    );
    expect(live().length).toBeLessThan(COUNT / 2);
  });

  test('typing replaces a selection over light blocks', async () => {
    view().getBlock(ids[2]);
    await wait();
    await userEvent.click(element(ids[2]).querySelector('v-text')!);
    selectText(ids[2], 6, ids[170], 6);
    await wait(50);
    await userEvent.keyboard('X');
    await wait(50);
    expect(note().children).toHaveLength(COUNT - 168);
    expect(note().children[2].text!.toString()).toBe(
      'Block X170 has some words'
    );

    doc.undo();
    await wait(50);
    expect(note().children).toHaveLength(COUNT);
    expect(shown(element(ids[100]))).toBe('Block 100 has some words');
  });

  test('the caret keeps its block a component', async () => {
    await userEvent.click(element(ids[2]).querySelector('v-text')!);
    await goTo(ids[190]);
    expect(isLight(ids[2])).toBe(false);
    expect(isLight(ids[20])).toBe(true);
    await userEvent.keyboard('!');
    await wait();
    expect(doc.getBlock(ids[2])!.model.text!.toString()).toContain('!');
  });

  describe('on a touch screen', () => {
    const touch = () =>
      window.dispatchEvent(
        new PointerEvent('pointermove', { pointerType: 'touch' })
      );

    test('passing by makes no components, and writing does', async () => {
      touch();
      await goTo(ids[150]);
      expect(isLight(ids[150])).toBe(true);
      expect(live().length).toBeLessThan(5);

      const text = element(ids[150]).querySelector('[data-light-text]')!;
      const node = document
        .createTreeWalker(text, NodeFilter.SHOW_TEXT)
        .nextNode()!;
      app
        .querySelector<HTMLElement>('affine-page-root')!
        .focus({ preventScroll: true });
      // The focus puts a caret at the beginning, a moment later.
      await settled();
      document.getSelection()!.collapse(node, 5);
      await settled();
      expect(isLight(ids[150])).toBe(false);
      expect(isLight(ids[153])).toBe(false);
      const caret = editor.host!.selection.find(TextSelection);
      expect(caret?.from).toEqual({ blockId: ids[150], index: 5, length: 0 });
      expect(document.getSelection()!.anchorNode!.isConnected).toBe(true);
    });

    test('a checkbox answers the first tap', async () => {
      const { model } = doc.getBlock(ids[154])!;
      doc.updateBlock(model, { type: 'todo' });
      touch();
      await goTo(ids[154]);
      expect(isLight(ids[154])).toBe(true);
      const box = element(ids[154])
        .querySelector('svg')!
        .getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      document
        .elementFromPoint(x, y)!
        .dispatchEvent(
          new MouseEvent('click', { bubbles: true, clientX: x, clientY: y })
        );
      await vi.waitFor(() =>
        expect((model.props as { checked?: boolean }).checked).toBe(true)
      );
    });
  });
});
