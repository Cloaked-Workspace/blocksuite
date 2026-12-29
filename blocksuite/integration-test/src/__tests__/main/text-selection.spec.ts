import type { ParagraphBlockModel } from '@blocksuite/affine-model';
import { type BlockComponent, TextSelection } from '@blocksuite/std';
import { Text } from '@blocksuite/store';
import { beforeEach, describe, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import * as Y from 'yjs';

import { wait } from '../utils/common.js';
import { addNote } from '../utils/edgeless.js';
import { setupEditor } from '../utils/setup.js';

let noteId: string;
let ids: string[];

const view = (id: string) => editor.host!.view.getBlock(id) as BlockComponent;
const texts = () =>
  doc
    .getBlock(noteId)!
    .model.children.map(child => child.text?.toString() ?? '');

function select(from: string, index: number, to?: string, toIndex = 0) {
  const { selection } = editor.host!;
  const length = to ? doc.getBlock(from)!.model.text!.length - index : 0;
  selection.setGroup('note', [
    selection.create(TextSelection, {
      from: { blockId: from, index, length },
      to: to ? { blockId: to, index: 0, length: toIndex } : null,
    }),
  ]);
}

/** The caret according to the editor, checked against the browser's own. */
function caret() {
  const { range, selection } = editor.host!;
  const model = selection.find(TextSelection);
  const native = document.getSelection()!;
  const dom = range.rangeToTextSelection(native.getRangeAt(0));
  expect(native.isCollapsed).toBe(true);
  expect(dom?.from).toEqual(model?.from);
  return [
    ids.indexOf(model!.from.blockId),
    model!.from.blockId,
    model!.from.index,
  ] as const;
}

beforeEach(async () => {
  const cleanup = await setupEditor('page');
  noteId = addNote(doc);
  const first = doc.getBlock(noteId)!.model.children[0] as ParagraphBlockModel;
  doc.updateBlock(first, { text: new Text('zero') });
  ids = [
    first.id,
    ...['one', 'two', 'three'].map(text =>
      doc.addBlock('affine:paragraph', { text: new Text(text) }, noteId)
    ),
  ];
  doc.resetHistory();
  await wait();
  await userEvent.click(view(ids[0]).querySelector('v-text')!);
  await wait();
  return cleanup;
});

describe('text selection follows edits', () => {
  test('typing waits for the edited block, not for the others', async () => {
    select(ids[1], 3);
    await wait();

    let visits = 0;
    const other = view(ids[3]);
    Object.defineProperty(other, 'updateComplete', {
      configurable: true,
      get() {
        visits++;
        return Promise.resolve(true);
      },
    });
    await userEvent.keyboard('abc');
    await wait();
    delete (other as { updateComplete?: unknown }).updateComplete;

    expect(texts()).toEqual(['zero', 'oneabc', 'two', 'three']);
    expect(caret()).toEqual([1, ids[1], 6]);
    expect(visits).toBe(0);
  });

  test('typing right after a split goes into the new block', async () => {
    select(ids[1], 2);
    await wait();
    await userEvent.keyboard('{Enter}xy');
    await wait();

    expect(texts()).toEqual(['zero', 'on', 'xye', 'two', 'three']);
    const created = doc.getBlock(noteId)!.model.children[2].id;
    expect(caret()).toEqual([-1, created, 2]);
  });

  test('typing right after a merge continues at the seam', async () => {
    select(ids[2], 0);
    await wait();
    await userEvent.keyboard('{Backspace}-');
    await wait();

    expect(texts()).toEqual(['zero', 'one-two', 'three']);
    expect(caret()).toEqual([1, ids[1], 4]);
  });

  test('undo and redo of a split restore text and caret', async () => {
    select(ids[1], 2);
    await wait();
    await userEvent.keyboard('{Enter}');
    await wait();
    expect(texts()).toHaveLength(5);

    doc.undo();
    await wait();
    expect(texts()).toEqual(['zero', 'one', 'two', 'three']);
    expect(caret()).toEqual([1, ids[1], 2]);

    doc.redo();
    await wait();
    expect(texts()).toEqual(['zero', 'on', 'e', 'two', 'three']);
  });

  test('typing over a selection across blocks', async () => {
    select(ids[1], 1, ids[3], 2);
    await wait();
    expect(document.getSelection()!.toString()).toMatch(/^ne\s*two\s*th$/);

    await userEvent.keyboard('X');
    await wait();
    expect(texts()).toEqual(['zero', 'oXree']);
    expect(caret()).toEqual([1, ids[1], 2]);
  });

  test('the caret stays put when someone else edits and adds blocks', async () => {
    select(ids[2], 3);
    await wait();

    const mine = doc.spaceDoc;
    const theirs = new Y.Doc();
    Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine));
    const blocks = theirs.getMap('blocks') as Y.Map<Y.Map<unknown>>;
    theirs.transact(() => {
      (blocks.get(ids[0])!.get('prop:text') as Y.Text).insert(0, 'their ');
      const copy = new Y.Map<unknown>();
      blocks.get(ids[0])!.forEach((value, key) => {
        copy.set(key, value instanceof Y.AbstractType ? value.clone() : value);
      });
      copy.set('sys:id', 'theirs');
      copy.set('prop:text', new Y.Text('added'));
      blocks.set('theirs', copy);
      (blocks.get(noteId)!.get('sys:children') as Y.Array<string>).insert(1, [
        'theirs',
      ]);
    });
    Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs), 'remote');
    await userEvent.keyboard('!');
    await wait();

    expect(texts()).toEqual(['their zero', 'added', 'one', 'two!', 'three']);
    expect(caret()).toEqual([2, ids[2], 4]);
  });

  test('selecting a block that is not rendered yet', async () => {
    const id = doc.addBlock(
      'affine:paragraph',
      { text: new Text('fresh') },
      noteId
    );
    select(id, 5);
    await wait();
    expect(caret()).toEqual([-1, id, 5]);
  });

  test('the caret follows a block that is moved', async () => {
    select(ids[3], 2);
    await wait();
    doc.moveBlocks(
      [doc.getBlock(ids[3])!.model],
      doc.getBlock(noteId)!.model,
      doc.getBlock(ids[0])!.model,
      true
    );
    select(ids[3], 4);
    await wait();
    expect(texts()).toEqual(['three', 'zero', 'one', 'two']);
    expect(caret()).toEqual([3, ids[3], 4]);
  });
});
