import type {
  DatabaseBlockModel,
  ParagraphBlockModel,
} from '@blocksuite/affine/model';
import {
  isActionItem,
  type SlashMenuActionItem,
  SlashMenuExtension,
  type SlashMenuItem,
  type SlashMenuItemTransform,
  SlashMenuOptionsExtension,
} from '@blocksuite/affine/widgets/slash-menu';
import { focusTextModel } from '@blocksuite/affine/rich-text';
import {
  DocModeExtension,
  DocModeService,
} from '@blocksuite/affine/shared/services';
import { LightBlocksExtension } from '@blocksuite/std';
import { type BlockModel, Text } from '@blocksuite/store';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import { wait } from '../utils/common.js';
import { addNote } from '../utils/edgeless.js';
import { setupEditor } from '../utils/setup.js';

/** Names as an application would give them in another language. */
const SWEDISH: Record<string, string> = {
  'Heading 1': 'Rubrik 1',
  'Heading 4': 'Rubrik 4',
  'Other Headings': 'Övriga rubriker (4–6)',
  Basic: 'Grundläggande',
};

const transformItem: SlashMenuItemTransform = item => {
  if (item.name === 'PDF') return null;
  return {
    ...item,
    name: SWEDISH[item.name] ?? item.name,
    group: item.group?.replace(
      /_(.*)@/,
      (_, name) => `_${SWEDISH[name] ?? name}@`
    ) as SlashMenuItem['group'],
  };
};

// The handle and the button are shown only when the mode is known.
class PageMode extends DocModeService {
  override getEditorMode() {
    return 'page' as const;
  }
}

let noteId: string;
let cleanup: () => Promise<void>;

const note = () => doc.getBlock(noteId)!.model;
const texts = () =>
  note().children.map(child => `${child.flavour}:${child.text ?? ''}`);
const menu = () => document.querySelector('affine-slash-menu');
const shownItems = () =>
  Array.from(
    menu()
      ?.shadowRoot?.querySelector('inner-slash-menu')
      ?.shadowRoot?.querySelectorAll('.slash-menu-item') ?? [],
    item => item.getAttribute('text')
  );
const items = (model: BlockModel) =>
  editor.std.get(SlashMenuExtension).getItems({ std: editor.std, model });
const find = (model: BlockModel, name: string) => {
  const item = items(model).find(item => item.name === name);
  if (!item || !isActionItem(item)) throw new Error(`No item: ${name}`);
  return item as SlashMenuActionItem;
};
const handle = () => document.querySelector('affine-drag-handle-widget')!;
const plus = () =>
  handle()
    .shadowRoot!.querySelector('affine-add-block-widget')
    ?.shadowRoot!.querySelector('button');

const open = async (lines: string[], light = false) => {
  cleanup = await setupEditor('page', [
    SlashMenuOptionsExtension({ transformItem }),
    DocModeExtension(new PageMode()),
    ...(light
      ? [LightBlocksExtension({ parents: ['affine:note'], threshold: 50 })]
      : []),
  ]);
  noteId = addNote(doc);
  doc.deleteBlock(note().children[0]);
  lines.forEach(line =>
    doc.addBlock('affine:paragraph', { text: new Text(line) }, noteId)
  );
  doc.resetHistory();
  window.focus();
  await wait(200);
};

const focusLine = async (model: BlockModel) => {
  focusTextModel(editor.std, model.id);
  await wait(50);
};

const pressPlus = async (model: BlockModel) => {
  const line = editor.std.view.getBlock(model.id)!;
  // From another place, so that the pointer moves.
  await userEvent.hover(editor);
  await userEvent.hover(line);
  await vi.waitFor(() =>
    expect(plus()!.getBoundingClientRect().width).toBeGreaterThan(0)
  );
  await userEvent.click(plus()!);
};

beforeEach(() => {
  document.querySelectorAll('affine-slash-menu').forEach(m => m.remove());
});

afterEach(() => cleanup());

describe('the button beside a block', () => {
  test('is there from the first block the pointer comes to', async () => {
    await open(['one', 'two']);
    await pressPlus(note().children[0]);
  });

  test('does not follow a finger that scrolls the page', async () => {
    await open(['one', 'two']);
    const line = editor.std.view.getBlock(note().children[0].id)!;
    const { left, top } = line.getBoundingClientRect();
    const move = async (pointerType: string) => {
      line.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          composed: true,
          cancelable: true,
          clientX: left + 20,
          clientY: top + 8,
          pointerType,
        })
      );
      await wait(100);
    };
    const shown = () => (plus()?.getBoundingClientRect().width ?? 0) > 0;
    await move('touch');
    expect(shown()).toBe(false);
    await move('mouse');
    expect(shown()).toBe(true);
    await move('touch');
    expect(shown()).toBe(false);
  });

  test('opens the menu in a new line, without a "/" in the text', async () => {
    await open(['one', 'two']);
    await pressPlus(note().children[0]);
    await vi.waitFor(() => expect(shownItems()).toContain('Rubrik 1'));
    expect(texts()).toEqual([
      'affine:paragraph:one',
      'affine:paragraph:',
      'affine:paragraph:two',
    ]);

    await userEvent.keyboard('rubrik 1'.replace(' ', ''));
    await vi.waitFor(() => expect(shownItems()[0]).toBe('Rubrik 1'));
    await userEvent.keyboard('{Enter}');
    await vi.waitFor(() => expect(menu()).toBeNull());
    const made = note().children[1] as ParagraphBlockModel;
    expect(made.props.type).toBe('h1');
    expect(made.props.text.toString()).toBe('');
  });

  test('uses an empty line that is there already', async () => {
    await open(['one', '', 'two']);
    await pressPlus(note().children[1]);
    await vi.waitFor(() => expect(menu()).not.toBeNull());
    expect(note().children).toHaveLength(3);
  });

  test.each(['{Escape}', '{Backspace}'])(
    '%s closes the menu and leaves the line',
    async key => {
      await open(['one', 'two']);
      await pressPlus(note().children[0]);
      await vi.waitFor(() => expect(shownItems()).toContain('Rubrik 1'));
      await userEvent.keyboard(key);
      await vi.waitFor(() => expect(menu()).toBeNull());
      expect(note().children).toHaveLength(3);
    }
  );
});

describe('the texts of the menu', () => {
  test('can be translated, and the built-in names still find items', async () => {
    await open(['']);
    const model = note().children[0];
    const names = items(model).map(item => item.name);
    expect(names.slice(0, 2)).toEqual(['Text', 'Rubrik 1']);
    expect(names).not.toContain('PDF');
    expect(items(model)[0].group).toBe('0_Grundläggande@0');

    await focusLine(model);
    await userEvent.keyboard('/');
    await vi.waitFor(() => expect(shownItems()).toContain('Rubrik 1'));
    await userEvent.keyboard('heading1');
    await vi.waitFor(() => expect(shownItems()[0]).toBe('Rubrik 1'));
  });

  test('a sub menu opens whatever its name is', async () => {
    await open(['']);
    const model = note().children[0];
    await focusLine(model);
    await userEvent.keyboard('/');
    await vi.waitFor(() => expect(shownItems()).toContain('Rubrik 1'));
    await userEvent.keyboard(
      '{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowRight}'
    );
    await vi.waitFor(() =>
      expect(document.querySelectorAll('inner-slash-menu')).toHaveLength(1)
    );
  });
});

describe('an item chosen in a menu of the application', () => {
  test('is done at the given block without the editor having the focus', async () => {
    await open(['one', 'two']);
    const model = note().children[0];
    const slash = editor.std.get(SlashMenuExtension);
    await slash.run(find(model, 'Table View'), { std: editor.std, model });
    expect(texts()).toEqual([
      'affine:paragraph:one',
      'affine:database:',
      'affine:paragraph:two',
    ]);
    expect(
      (note().children[1] as DatabaseBlockModel).props.views$.value[0].mode
    ).toBe('table');
  });

  test('takes a block that was just added, and the place in its text', async () => {
    await open(['one']);
    const slash = editor.std.get(SlashMenuExtension);
    const id = doc.addBlock(
      'affine:paragraph',
      { text: new Text('before after') },
      noteId
    );
    const model = doc.getModelById(id)!;
    await slash.run(find(model, 'Today'), { std: editor.std, model }, 7);
    await vi.waitFor(() =>
      expect(model.text!.toString()).toMatch(/^before \d{4}-\d\d-\d\dafter$/)
    );
  });

  test('reaches a block far from the screen in a long document', async () => {
    await open(
      Array.from({ length: 200 }, (_, i) => `line ${i}`),
      true
    );
    const model = note().children[180];
    expect(editor.std.view.peekBlock(model.id)).toBeNull();
    const slash = editor.std.get(SlashMenuExtension);
    await slash.run(find(model, 'Rubrik 1'), { std: editor.std, model });
    await vi.waitFor(() =>
      expect((model as ParagraphBlockModel).props.type).toBe('h1')
    );
  });

  test('is not done in a document that may only be read', async () => {
    await open(['one']);
    const model = note().children[0];
    const item = find(model, 'Table View');
    doc.readonly = true;
    await editor.std
      .get(SlashMenuExtension)
      .run(item, { std: editor.std, model });
    expect(note().children).toHaveLength(1);
  });
});
