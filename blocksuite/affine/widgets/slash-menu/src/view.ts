import {
  type ViewExtensionContext,
  ViewExtensionProvider,
} from '@blocksuite/affine-ext-loader';
import { z } from 'zod';

import { effects } from './effects';
import { SlashMenuExtension, SlashMenuOptionsExtension } from './extensions';
import type { SlashMenuItemTransform } from './types';

const optionsSchema = z.object({
  transformItem: z.optional(
    z.custom<SlashMenuItemTransform>(value => typeof value === 'function')
  ),
});

export class SlashMenuViewExtension extends ViewExtensionProvider<
  z.infer<typeof optionsSchema>
> {
  override name = 'affine-slash-menu-widget';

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
    if (this.isMobile(context.scope)) return;
    context.register(SlashMenuExtension);
    if (options?.transformItem) {
      context.register(
        SlashMenuOptionsExtension({ transformItem: options.transformItem })
      );
    }
  }
}
