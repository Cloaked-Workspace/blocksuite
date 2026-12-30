import {
  type ViewExtensionContext,
  ViewExtensionProvider,
} from '@blocksuite/affine-ext-loader';
import { z } from 'zod';

import { EdgelessClipboardImageConfig } from './edgeless-clipboard-config';
import { effects } from './effects';
import {
  type ImageBlockConfig,
  ImageBlockConfigExtension,
} from './image-block-config';
import { ImageEdgelessBlockInteraction } from './image-edgeless-block';
import { ImageBlockSpec } from './image-spec';

const optionsSchema = z.object({
  getText: z.optional(
    z.custom<ImageBlockConfig['getText']>(value => typeof value === 'function')
  ),
});

export class ImageViewExtension extends ViewExtensionProvider<
  z.infer<typeof optionsSchema>
> {
  override name = 'affine-image-block';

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
    context.register(ImageBlockSpec);
    if (options?.getText) {
      context.register(ImageBlockConfigExtension({ getText: options.getText }));
    }
    if (this.isEdgeless(context.scope)) {
      context.register(EdgelessClipboardImageConfig);
      context.register(ImageEdgelessBlockInteraction);
    }
  }
}
