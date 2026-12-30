import { sha } from '@blocksuite/global/utils';
import type { BlockStdScope } from '@blocksuite/std';
import type { TransformerMiddleware } from '@blocksuite/store';
import { filter, map, mergeMap } from 'rxjs';

import { prepareBlockUpload } from '../../utils/block-upload';

const ALLOWED_FLAVOURS = new Set(['affine:attachment', 'affine:image']);

export const uploadMiddleware = (
  std: BlockStdScope,
  concurrent = 5
): TransformerMiddleware => {
  const blockView$ = std.view.viewUpdated.pipe(
    filter(payload => payload.type === 'block'),
    filter(payload => ALLOWED_FLAVOURS.has(payload.view.model.flavour))
  );

  return ({ assetsManager }) => {
    const blockViewSubscription = blockView$
      .pipe(
        filter(payload => payload.method === 'add'),
        map(({ view: { model } }) => {
          const pending = assetsManager.uploadingAssetsMap.get(model.id);
          if (!pending) return null;

          // Taken once: the view is added again when the block is moved, or
          // when undo or redo brings it back.
          assetsManager.uploadingAssetsMap.delete(model.id);

          const { blob, mapInto } = pending;
          return prepareBlockUpload(model.store, model.id, blob, {
            upload: async () => {
              const blobId = await sha(await blob.arrayBuffer());

              assetsManager.getAssets().set(blobId, blob);

              await assetsManager.writeToBlob(blobId);

              return blobId;
            },
            mapInto,
          });
        }),
        filter(upload => upload !== null),
        mergeMap(upload => upload(), concurrent)
      )
      .subscribe();

    return () => {
      blockViewSubscription.unsubscribe();
    };
  };
};
