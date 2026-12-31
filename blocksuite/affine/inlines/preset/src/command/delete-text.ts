import { RootBlockModel } from '@blocksuite/affine-model';
import { matchModels } from '@blocksuite/affine-shared/utils';
import { type Command, TextSelection } from '@blocksuite/std';
import type { Text } from '@blocksuite/store';

export const deleteTextCommand: Command<{
  currentTextSelection?: TextSelection;
  textSelection?: TextSelection;
}> = (ctx, next) => {
  const textSelection = ctx.textSelection ?? ctx.currentTextSelection;
  if (!textSelection) return;

  const range = ctx.std.range.textSelectionToRange(textSelection);
  if (!range) return;
  const selectedModels = ctx.std.range.getSelectedModelsByRange(range, {
    mode: 'flat',
  });

  const { from, to } = textSelection;

  const fromModel = selectedModels.find(({ id }) => from.blockId === id);
  if (!fromModel) return;

  let fromText: Text | undefined;
  if (matchModels(fromModel, [RootBlockModel])) {
    fromText = fromModel.props.title;
  } else {
    fromText = fromModel.text;
  }
  if (!fromText) return;
  if (!to) {
    fromText.delete(from.index, from.length);
    ctx.std.selection.setGroup('note', [
      ctx.std.selection.create(TextSelection, {
        from: {
          blockId: from.blockId,
          index: from.index,
          length: 0,
        },
        to: null,
      }),
    ]);
    return next();
  }

  const toModel = selectedModels.find(({ id }) => to.blockId === id);
  if (!toModel) return;

  const toText = toModel.text;
  if (!toText) return;

  fromText.delete(from.index, from.length);
  toText.delete(0, to.length);

  fromText.join(toText);

  selectedModels
    .filter(model => model !== fromModel)
    .forEach(model => {
      ctx.std.store.deleteBlock(model, {
        bringChildrenTo: model === toModel ? fromModel : undefined,
      });
    });

  ctx.std.selection.setGroup('note', [
    ctx.std.selection.create(TextSelection, {
      from: {
        blockId: from.blockId,
        index: from.index,
        length: 0,
      },
      to: null,
    }),
  ]);

  next();
};
