import {
  addImages,
  addSiblingImageBlocks,
  type ImageBlockComponent,
  type ImageBlockConfig,
} from '@blocksuite/affine/blocks/image';
import { ImageViewExtension } from '@blocksuite/affine/blocks/image/view';
import type { ImageBlockModel } from '@blocksuite/affine/model';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import { getTestViewManager } from '../../view.js';
import { wait } from '../utils/common.js';
import { addNote, getSurface } from '../utils/edgeless.js';
import { setupEditor } from '../utils/setup.js';

const TEXT = 'Laddar upp bilden…';
const FAILED = 'Bilden kunde inte laddas upp';

let cleanup: () => Promise<void>;
let noteId: string;
/** Uploads that the fake server has received but not answered. */
let pending: { succeed: () => void; fail: () => void }[];
let blobs: Map<string, Blob>;
let downloads: string[];

async function pngFile(name = 'a.png', color = 'teal') {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 400, 200);
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r));
  return new File([blob!], name, { type: 'image/png' });
}

async function setup(
  mode: 'page' | 'edgeless',
  options: Partial<ImageBlockConfig> = {
    getText: key =>
      ({ image: undefined, uploading: TEXT, uploadFailed: FAILED })[key],
  }
) {
  getTestViewManager().configure(ImageViewExtension, options);
  cleanup = await setupEditor(mode);
  noteId = addNote(doc);
  doc.resetHistory();

  pending = [];
  blobs = new Map();
  downloads = [];
  const { main } = doc.blobSync;
  vi.spyOn(main, 'set').mockImplementation(
    (key, value) =>
      new Promise((resolve, reject) => {
        pending.push({
          succeed: () => {
            blobs.set(key, value);
            resolve(key);
          },
          fail: () => reject(new Error('upload failed')),
        });
      })
  );
  vi.spyOn(main, 'get').mockImplementation(async key => {
    downloads.push(key);
    return blobs.get(key) ?? null;
  });
  await wait();
}

const note = () => doc.getBlock(noteId)!.model;
const images = () =>
  doc.getModelsByFlavour('affine:image') as ImageBlockModel[];
const view = (id: string) =>
  editor.host!.view.getBlock(id) as ImageBlockComponent;
const paragraph = () => note().children[0];

const received = (count = 1) =>
  vi.waitFor(() => expect(pending.length).toBe(count));
const shows = (id: string, text: string) =>
  vi.waitFor(() => expect(view(id).textContent).toContain(text));
const spins = (id: string) => view(id).querySelector('.spinner') !== null;

async function showsImage(id: string) {
  await vi.waitFor(() => {
    const img = view(id)?.querySelector('img');
    expect(img?.complete).toBe(true);
    expect(img?.naturalWidth).toBe(400);
  });
}

async function insert(files?: File[]) {
  return addSiblingImageBlocks(
    editor.std,
    files ?? [await pngFile()],
    paragraph()
  );
}

async function paste(files: File[]) {
  await userEvent.click(view(paragraph().id));
  const clipboardData = new DataTransfer();
  files.forEach(file => clipboardData.items.add(file));
  editor.host!.dispatchEvent(
    new ClipboardEvent('paste', {
      clipboardData,
      bubbles: true,
      cancelable: true,
    })
  );
}

afterEach(async () => {
  vi.restoreAllMocks();
  getTestViewManager().configure(ImageViewExtension, {});
  await cleanup();
});

describe('a long page of images on a server that has an address for them', () => {
  const far = () => images().at(-1)!.id;
  const placeholder = (id: string) =>
    view(id).querySelector<HTMLElement>('.affine-image-placeholder');
  let address: string;

  beforeEach(async () => {
    await setup('page');
    const file = await pngFile();
    address = URL.createObjectURL(file);
    doc.blobSync.main.url = () => address;
    for (let i = 0; i < 30; i++) {
      blobs.set(`${i}`, file);
      doc.addBlock(
        'affine:image',
        { sourceId: `${i}`, width: 400, height: 200 },
        noteId
      );
    }
    await showsImage(images()[0].id);
  });

  afterEach(() => {
    delete doc.blobSync.main.url;
    URL.revokeObjectURL(address);
  });

  test('fetches near the screen and releases far from it, at the same height', async () => {
    expect(downloads).not.toContain('29');
    expect(placeholder(far())!.getBoundingClientRect().height).toBe(200);
    const height = document.documentElement.scrollHeight;

    view(far()).scrollIntoView();
    await showsImage(far());
    await vi.waitFor(() => expect(placeholder(images()[0].id)).not.toBeNull());
    expect(view(images()[0].id).querySelector('img')).toBeNull();
    expect(document.documentElement.scrollHeight).toBe(height);

    view(images()[0].id).scrollIntoView();
    await showsImage(images()[0].id);
  });

  test('a print has all of them', async () => {
    expect(view(far()).querySelector('img')).toBeNull();

    window.dispatchEvent(new Event('beforeprint'));
    for (const { id } of images()) {
      expect(view(id).querySelectorAll('img').length).toBe(1);
    }
    await showsImage(far());
    expect(placeholder(far())!.getBoundingClientRect().height).toBe(200);

    window.dispatchEvent(new Event('afterprint'));
    expect(view(far()).querySelector('img')).toBeNull();
    await showsImage(images()[0].id);
  });
});

describe('page', () => {
  beforeEach(() => setup('page'));

  test('an inserted image shows at once and becomes a normal image', async () => {
    const [id] = await insert();
    await received();

    expect(note().children.map(child => child.id)).toEqual([
      paragraph().id,
      id,
    ]);
    await shows(id, TEXT);
    await showsImage(id);
    expect(spins(id)).toBe(true);
    // Other tabs must not be pointed to a file the server does not have.
    expect(images()[0].props.sourceId).toBeFalsy();

    pending[0].succeed();
    await vi.waitFor(() => expect(images()[0].props.sourceId).toBeTruthy());
    await vi.waitFor(() => expect(spins(id)).toBe(false));
    expect(view(id).textContent).not.toContain(TEXT);
    await showsImage(id);
    expect(downloads).toEqual([]);
  });

  test('a pasted image shows at once and becomes a normal image', async () => {
    await paste([await pngFile()]);
    await received();

    const { id } = images()[0];
    await shows(id, TEXT);
    await showsImage(id);

    pending[0].succeed();
    await vi.waitFor(() => expect(images()[0].props.sourceId).toBeTruthy());
    await vi.waitFor(() => expect(spins(id)).toBe(false));
    await showsImage(id);
    expect(downloads).toEqual([]);
  });

  test('more pasted images than are uploaded at a time all show it', async () => {
    const files = await Promise.all(
      ['red', 'green', 'blue', 'cyan', 'pink', 'gold', 'gray'].map(color =>
        pngFile(`${color}.png`, color)
      )
    );
    await paste(files);
    await received(5);
    expect(images().length).toBe(7);
    for (const { id } of images()) await shows(id, TEXT);

    pending.slice(0, 5).forEach(({ succeed }) => succeed());
    await received(7);
    pending.slice(5).forEach(({ succeed }) => succeed());
    await vi.waitFor(() =>
      expect(new Set(images().map(m => m.props.sourceId)).size).toBe(7)
    );
  });

  test.for(['insert', 'paste'])(
    'a failed upload stops the spinner: %s',
    async how => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      if (how === 'insert') await insert();
      else await paste([await pngFile()]);
      await received();
      const { id } = images()[0];
      await shows(id, TEXT);

      pending[0].fail();
      await shows(id, FAILED);
      expect(spins(id)).toBe(false);
      expect(view(id).querySelector('img')).toBeNull();
      expect(images()[0].props.sourceId).toBeFalsy();
    }
  );

  test.for(['insert', 'paste'])(
    'undo during the upload removes the image for good, redo gets it back: %s',
    async how => {
      if (how === 'insert') await insert();
      else await paste([await pngFile()]);
      await received();
      const { id } = images()[0];

      doc.undo();
      expect(images()).toEqual([]);
      pending[0].succeed();
      await wait(50);
      expect(images()).toEqual([]);
      expect(doc.canRedo).toBe(true);

      doc.redo();
      await vi.waitFor(() => expect(images()[0].props.sourceId).toBeTruthy());
      expect(images()[0].id).toBe(id);
      await showsImage(id);
      expect(spins(id)).toBe(false);
    }
  );

  test('redo during the upload shows it again', async () => {
    const [id] = await insert();
    await received();
    doc.undo();
    await wait();
    doc.redo();
    await wait();
    await shows(id, TEXT);
    await showsImage(id);

    pending[0].succeed();
    await vi.waitFor(() => expect(images()[0].props.sourceId).toBeTruthy());
    expect(pending.length).toBe(1);
  });

  test('an image deleted during the upload stays deleted', async () => {
    await insert();
    await received();
    doc.captureSync();
    doc.deleteBlock(images()[0]);
    pending[0].succeed();
    await wait(50);
    expect(images()).toEqual([]);
  });

  test('finishing the upload is not an undo step', async () => {
    const [id] = await insert();
    await received();
    pending[0].succeed();
    await vi.waitFor(() => expect(images()[0].props.sourceId).toBeTruthy());

    doc.undo();
    expect(images()).toEqual([]);
    expect(doc.canUndo).toBe(false);
    await wait();
    doc.redo();
    expect(images()[0].props.sourceId).toBeTruthy();
    await wait();
    await showsImage(id);
  });

  test('a pasted image can be moved during the upload', async () => {
    await paste([await pngFile()]);
    await received();
    const other = addNote(doc);
    const { id } = images()[0];
    doc.moveBlocks(images(), doc.getBlock(other)!.model);
    await wait();
    await shows(id, TEXT);
    await showsImage(id);

    pending[0].succeed();
    await vi.waitFor(() => expect(images()[0].props.sourceId).toBeTruthy());
    await showsImage(id);
  });

  test('a file the browser cannot show has the spinner on the card', async () => {
    await paste([new File(['not an image'], 'a.png', { type: 'image/png' })]);
    await received();
    const { id } = images()[0];
    await vi.waitFor(() =>
      expect(
        view(id).querySelector('affine-image-fallback-card .spinner')
      ).not.toBeNull()
    );
    await shows(id, TEXT);

    pending[0].succeed();
    await vi.waitFor(() => expect(images()[0].props.sourceId).toBeTruthy());
    await vi.waitFor(() => expect(spins(id)).toBe(false));
  });
});

test('the built-in texts are used when none are configured', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await setup('page', {});
  const [id] = await insert();
  await shows(id, 'Uploading image…');
  await received();
  pending[0].fail();
  await shows(id, 'Failed to upload image');
});

test('an image on the canvas shows at once and becomes a normal image', async () => {
  await setup('edgeless');
  getSurface(doc, editor);
  const [id] = await addImages(editor.std, [await pngFile()], {});
  await received();
  await shows(id, TEXT);
  await showsImage(id);

  pending[0].succeed();
  await vi.waitFor(() => expect(images()[0].props.sourceId).toBeTruthy());
  await vi.waitFor(() => expect(spins(id)).toBe(false));
  await showsImage(id);
  expect(downloads).toEqual([]);
});
