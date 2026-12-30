import type { BlockProps, Store } from '@blocksuite/store';
import {
  computed,
  type ReadonlySignal,
  type Signal,
  signal,
} from '@preact/signals-core';

/**
 * What this tab knows about a file it is uploading for a block. It lives in
 * memory only and is never written to the document.
 */
export type BlockUpload =
  | {
      /** `uploaded` lasts only while the block is being given its blob id. */
      status: 'uploading' | 'uploaded';
      blob: Blob;
    }
  | { status: 'failed' };

type BlockUploads = ReadonlyMap<string, BlockUpload>;

const uploadsOfDoc = new WeakMap<Store['doc'], Signal<BlockUploads>>();

function getUploads$(store: Store) {
  let uploads$ = uploadsOfDoc.get(store.doc);
  if (!uploads$) {
    uploads$ = signal<BlockUploads>(new Map());
    uploadsOfDoc.set(store.doc, uploads$);
  }
  return uploads$;
}

function setUpload(store: Store, blockId: string, upload: BlockUpload | null) {
  const uploads$ = getUploads$(store);
  const uploads = new Map(uploads$.peek());
  if (upload) uploads.set(blockId, upload);
  else uploads.delete(blockId);
  uploads$.value = uploads;
}

export function getBlockUpload$(
  store: Store,
  blockId: string
): ReadonlySignal<BlockUpload | null> {
  const uploads$ = getUploads$(store);
  return computed(() => uploads$.value.get(blockId) ?? null);
}

/**
 * Runs `fn` now if the block exists. Otherwise it was undone or deleted, and
 * `fn` runs only if redo or undo brings it back.
 */
async function whenBlockExists(
  store: Store,
  blockId: string,
  fn: () => void | Promise<void>
) {
  if (store.hasBlock(blockId)) {
    await fn();
    return;
  }

  const subscription = store.slots.blockUpdated.subscribe(({ type, id }) => {
    if (type !== 'add' || id !== blockId) return;
    subscription.unsubscribe();
    // The block is still being added to the store here.
    queueMicrotask(() => {
      whenBlockExists(store, blockId, fn).catch(console.error);
    });
  });
}

/**
 * Marks the block as uploading right away, and returns the function that does
 * the upload and then writes the blob id to the block.
 *
 * The write is not an undo step of its own, and it never recreates a block that
 * was removed in the meantime.
 */
export function prepareBlockUpload(
  store: Store,
  blockId: string,
  blob: Blob,
  {
    upload,
    mapInto,
  }: {
    upload: () => Promise<string>;
    mapInto: (blobId: string) => Partial<BlockProps>;
  }
): () => Promise<void> {
  setUpload(store, blockId, { status: 'uploading', blob });

  const fail = (err: unknown) => {
    console.error(err);
    setUpload(store, blockId, { status: 'failed' });
  };

  const write = (blobId: string) => {
    try {
      if (store.readonly) {
        throw new Error('Cannot save an uploaded file in readonly mode');
      }
      setUpload(store, blockId, { status: 'uploaded', blob });
      store.transact(() => {
        store.updateBlock(blockId, mapInto(blobId));
      }, false);
      setUpload(store, blockId, null);
    } catch (err) {
      fail(err);
    }
  };

  return () =>
    whenBlockExists(store, blockId, async () => {
      let blobId: string;
      try {
        blobId = await upload();
      } catch (err) {
        fail(err);
        return;
      }
      await whenBlockExists(store, blockId, () => write(blobId));
    });
}
