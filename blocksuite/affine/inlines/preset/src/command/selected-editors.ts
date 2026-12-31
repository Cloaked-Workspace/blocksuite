import type {
  AffineInlineEditor,
  AffineTextAttributes,
} from '@blocksuite/affine-shared/types';
import type { BlockStdScope, TextSelection } from '@blocksuite/std';
import {
  INLINE_ROOT_ATTR,
  InlineEditor,
  type InlineRange,
  type InlineRootElement,
} from '@blocksuite/std/inline';
import type { BlockModel } from '@blocksuite/store';

import { DefaultInlineManagerExtension } from '../default-inline-manager.js';

/**
 * The inline editor of each block, with the part of its text that the selection
 * covers, or all of it without a selection. A block drawn without a component
 * (see `LightBlocks` in std) gets an editor that is not on the page: enough to
 * read and change the formats of its text.
 */
export function getSelectedInlineEditors(
  std: BlockStdScope,
  models: BlockModel[],
  selection?: TextSelection
): [AffineInlineEditor, InlineRange][] {
  return models.flatMap(model => {
    const { text } = model;
    const inlineEditor =
      std.view
        .peekBlock(model.id)
        ?.querySelector<InlineRootElement<AffineTextAttributes>>(
          `[${INLINE_ROOT_ATTR}]`
        )?.inlineEditor ??
      (text && detachedEditor(std, text.yText));
    if (!inlineEditor) return [];

    const part = [selection?.from, selection?.to].find(
      point => point?.blockId === model.id
    );
    const { index, length } = part ?? {
      index: 0,
      length: inlineEditor.yTextLength,
    };
    return [[inlineEditor, { index, length }]];
  });
}

function detachedEditor(
  std: BlockStdScope,
  yText: AffineInlineEditor['yText']
): AffineInlineEditor {
  const manager = std.get(DefaultInlineManagerExtension.identifier);
  const editor: AffineInlineEditor = new InlineEditor<AffineTextAttributes>(
    yText,
    { isEmbed: manager.embedChecker }
  );
  editor.setAttributeSchema(manager.getSchema());
  editor.setReadonly(std.store.readonly);
  return editor;
}
