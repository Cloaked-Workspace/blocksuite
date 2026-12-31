import { clearMarksOnDiscontinuousInput } from '@blocksuite/affine-rich-text';
import { getModelsInSelectionCommand } from '@blocksuite/affine-shared/commands';
import type {
  AffineTextAttributes,
  AffineTextStyleAttributes,
} from '@blocksuite/affine-shared/types';
import type { Command, TextSelection } from '@blocksuite/std';

import { FORMAT_TEXT_SUPPORT_FLAVOURS } from './consts.js';
import { getSelectedInlineEditors } from './selected-editors.js';

// for text selection
export const formatTextCommand: Command<{
  currentTextSelection?: TextSelection;
  textSelection?: TextSelection;
  styles: AffineTextStyleAttributes;
  mode?: 'replace' | 'merge';
}> = (ctx, next) => {
  const { styles, mode = 'merge' } = ctx;

  const textSelection = ctx.textSelection ?? ctx.currentTextSelection;
  if (!textSelection) return;

  const success = ctx.std.command
    .chain()
    .pipe(getModelsInSelectionCommand, {
      textSelection,
      types: ['text'],
    })
    .pipe(({ selectedModels }, next) => {
      const models = selectedModels.filter(({ flavour }) =>
        FORMAT_TEXT_SUPPORT_FLAVOURS.includes(flavour)
      );
      if (models.length === 0) return;

      getSelectedInlineEditors(ctx.std, models, textSelection).forEach(
        ([inlineEditor, inlineRange]) => {
          if (inlineRange.length === 0) {
            const delta = inlineEditor.getDeltaByRangeIndex(inlineRange.index);

            inlineEditor.setMarks({
              ...inlineEditor.marks,
              ...Object.fromEntries(
                Object.entries(styles).map(([key, value]) => {
                  if (typeof value === 'boolean') {
                    return [
                      key,
                      (inlineEditor.marks &&
                        inlineEditor.marks[
                          key as keyof AffineTextAttributes
                        ]) ||
                      (delta &&
                        delta.attributes &&
                        delta.attributes[key as keyof AffineTextAttributes])
                        ? null
                        : value,
                    ];
                  }
                  return [key, value];
                })
              ),
            });
            clearMarksOnDiscontinuousInput(inlineEditor);
          } else {
            inlineEditor.formatText(inlineRange, styles, {
              mode,
            });
          }
        }
      );

      Promise.all(
        models.map(({ id }) => ctx.std.view.peekBlock(id)?.updateComplete)
      )
        .then(() => {
          ctx.std.range.syncTextSelectionToRange(textSelection);
        })
        .catch(console.error);

      next();
    })
    .run();

  if (success) next();
};
