import {
  getBlockSelectionsCommand,
  getModelsInSelectionCommand,
  getTextSelectionCommand,
} from '@blocksuite/affine-shared/commands';
import type {
  AffineInlineEditor,
  AffineTextAttributes,
} from '@blocksuite/affine-shared/types';
import {
  BLOCK_ID_ATTR,
  type BlockComponent,
  type Chain,
  type InitCommandCtx,
} from '@blocksuite/std';
import {
  INLINE_ROOT_ATTR,
  type InlineRange,
  type InlineRootElement,
} from '@blocksuite/std/inline';

import {
  FORMAT_BLOCK_SUPPORT_FLAVOURS,
  FORMAT_NATIVE_SUPPORT_FLAVOURS,
  FORMAT_TEXT_SUPPORT_FLAVOURS,
} from './consts.js';
import { getSelectedInlineEditors } from './selected-editors.js';

function getCombinedFormatFromInlineEditors(
  inlineEditors: SelectedInlineEditor[]
): AffineTextAttributes {
  const formatArr: AffineTextAttributes[] = [];
  inlineEditors.forEach(([inlineEditor, inlineRange]) => {
    if (!inlineRange) return;

    const format = inlineEditor.getFormat(inlineRange);
    formatArr.push(format);
  });

  if (formatArr.length === 0) return {};

  // format will be active only when all inline editors have the same format.
  return formatArr.reduce((acc, cur) => {
    const newFormat: AffineTextAttributes = {};
    for (const key in acc) {
      const typedKey = key as keyof AffineTextAttributes;
      if (acc[typedKey] === cur[typedKey]) {
        // This cast is secure because we have checked that the value of the key is the same.

        newFormat[typedKey] = acc[typedKey] as any;
      }
    }
    return newFormat;
  });
}

type SelectedInlineEditor = [AffineInlineEditor, InlineRange | null];

function handleCurrentSelection(
  chain: Chain<InitCommandCtx>,
  handler: (
    inlineEditors: SelectedInlineEditor[]
  ) => { textAttributes: AffineTextAttributes } | boolean | void
): Chain<InitCommandCtx & { textAttributes: AffineTextAttributes }> {
  return chain.try(chain => [
    // text selection, corresponding to `formatText` command
    chain
      .pipe(getTextSelectionCommand)
      .pipe(getModelsInSelectionCommand, { types: ['text'] })
      .pipe((ctx, next) => {
        const models = ctx.selectedModels.filter(({ flavour }) =>
          FORMAT_TEXT_SUPPORT_FLAVOURS.includes(flavour)
        );
        if (models.length === 0) return false;

        const result = handler(
          getSelectedInlineEditors(ctx.std, models, ctx.currentTextSelection)
        );
        if (!result) return false;
        if (result === true) {
          return next();
        }
        return next(result);
      }),
    // block selection, corresponding to `formatBlock` command
    chain
      .pipe(getBlockSelectionsCommand)
      .pipe(getModelsInSelectionCommand, { types: ['block'] })
      .pipe((ctx, next) => {
        const models = ctx.selectedModels.filter(({ flavour }) =>
          FORMAT_BLOCK_SUPPORT_FLAVOURS.includes(flavour)
        );
        if (models.length === 0) return false;

        const result = handler(
          getSelectedInlineEditors(ctx.std, models).filter(
            ([inlineEditor]) => inlineEditor.yTextLength > 0
          )
        );
        if (!result) return false;
        if (result === true) {
          return next();
        }
        return next(result);
      }),
    // native selection, corresponding to `formatNative` command
    chain.pipe((ctx, next) => {
      const selectedInlineEditors = Array.from<InlineRootElement>(
        ctx.std.host.querySelectorAll(`[${INLINE_ROOT_ATTR}]`)
      )
        .filter(el => {
          const selection = document.getSelection();
          if (!selection || selection.rangeCount === 0) return false;
          const range = selection.getRangeAt(0);

          return range.intersectsNode(el);
        })
        .filter(el => {
          const block = el.closest<BlockComponent>(`[${BLOCK_ID_ATTR}]`);
          if (block) {
            return FORMAT_NATIVE_SUPPORT_FLAVOURS.includes(block.model.flavour);
          }
          return false;
        })
        .map(({ inlineEditor }): SelectedInlineEditor => [
          inlineEditor,
          inlineEditor.getInlineRange(),
        ]);

      const result = handler(selectedInlineEditors);
      if (!result) return false;
      if (result === true) {
        return next();
      }
      return next(result);
    }),
  ]);
}

export function getCombinedTextAttributes(chain: Chain<InitCommandCtx>) {
  return handleCurrentSelection(chain, inlineEditors => ({
    textAttributes: getCombinedFormatFromInlineEditors(inlineEditors),
  }));
}

export function isFormatSupported(chain: Chain<InitCommandCtx>) {
  return handleCurrentSelection(chain, inlineEditors => {
    if (inlineEditors.length === 1) {
      const [inlineEditor] = inlineEditors[0];
      // Null when whole blocks are selected.
      const inlineRange = inlineEditor.getInlineRange();

      // support block selection
      if (!inlineRange) return true;

      if (inlineRange.length !== 1) return true;

      // skip embed node
      const delta = inlineEditor.getDeltaByRangeIndex(inlineRange.index + 1);
      if (!delta) return true;

      const isEmbed = inlineEditor.isEmbed(delta);
      if (isEmbed) return false;

      return true;
    }
    return inlineEditors.length > 0;
  });
}
