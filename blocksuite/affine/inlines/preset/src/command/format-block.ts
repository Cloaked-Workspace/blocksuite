import { getModelsInSelectionCommand } from '@blocksuite/affine-shared/commands';
import type { AffineTextAttributes } from '@blocksuite/affine-shared/types';
import type { BlockSelection, Command } from '@blocksuite/std';

import { FORMAT_BLOCK_SUPPORT_FLAVOURS } from './consts.js';
import { getSelectedInlineEditors } from './selected-editors.js';

// for block selection
export const formatBlockCommand: Command<{
  currentBlockSelections?: BlockSelection[];
  blockSelections?: BlockSelection[];
  styles: AffineTextAttributes;
  mode?: 'replace' | 'merge';
}> = (ctx, next) => {
  const blockSelections = ctx.blockSelections ?? ctx.currentBlockSelections;
  if (!blockSelections) {
    console.error(
      '`blockSelections` is required, you need to pass it in args or use `getBlockSelections` command before adding this command to the pipeline.'
    );
    return;
  }

  if (blockSelections.length === 0) return;

  const styles = ctx.styles;
  const mode = ctx.mode ?? 'merge';

  const success = ctx.std.command
    .chain()
    .pipe(getModelsInSelectionCommand, {
      blockSelections,
      types: ['block'],
    })
    .pipe(({ selectedModels }, next) => {
      const models = selectedModels.filter(({ flavour }) =>
        FORMAT_BLOCK_SUPPORT_FLAVOURS.includes(flavour)
      );
      if (models.length === 0) return;

      getSelectedInlineEditors(ctx.std, models).forEach(
        ([inlineEditor, inlineRange]) => {
          inlineEditor.formatText(inlineRange, styles, { mode });
        }
      );

      next();
    })
    .run();

  if (success) next();
};
