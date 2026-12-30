import { ConfigExtensionFactory } from '@blocksuite/std';

/** The texts the image block shows while it has no image to show. */
export type ImageBlockTextKey = 'image' | 'uploading' | 'uploadFailed';

export interface ImageBlockConfig {
  /** The built-in English text is used when this returns `undefined`. */
  getText: (key: ImageBlockTextKey) => string | undefined;
}

export const imageBlockTexts: Record<ImageBlockTextKey, string> = {
  image: 'Image',
  uploading: 'Uploading image…',
  uploadFailed: 'Failed to upload image',
};

export const ImageBlockConfigExtension =
  ConfigExtensionFactory<ImageBlockConfig>('affine:image');
