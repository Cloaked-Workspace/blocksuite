import {
  type ViewExtensionContext,
  ViewExtensionProvider,
} from '@blocksuite/affine-ext-loader';
import { z } from 'zod';

import { dragHandleWidget } from '.';
import { DragHandleOptionsExtension } from './config';
import { effects } from './effects';

const optionsSchema = z.object({
  addBlockLabel: z.string().optional(),
});

export class DragHandleViewExtension extends ViewExtensionProvider<
  z.infer<typeof optionsSchema>
> {
  override name = 'affine-drag-handle-widget';

  override schema = optionsSchema;

  override effect() {
    super.effect();
    effects();
  }

  override setup(
    context: ViewExtensionContext,
    options?: z.infer<typeof optionsSchema>
  ) {
    super.setup(context, options);
    context.register(dragHandleWidget);
    if (options?.addBlockLabel) {
      context.register(
        DragHandleOptionsExtension({ addBlockLabel: options.addBlockLabel })
      );
    }
  }
}
