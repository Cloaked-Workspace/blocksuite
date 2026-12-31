import type { TextAlign } from '@blocksuite/affine-model';
import {
  getBlockSelectionsCommand,
  getImageSelectionsCommand,
  getModelsInSelectionCommand,
  getTextSelectionCommand,
} from '@blocksuite/affine-shared/commands';
import {
  type BlockComponent,
  type Command,
  TextSelection,
} from '@blocksuite/std';

type UpdateBlockAlignConfig = {
  textAlign: TextAlign;
  selectedBlocks?: BlockComponent[];
};

export const updateBlockAlign: Command<UpdateBlockAlignConfig> = (
  ctx,
  next
) => {
  const { std, textAlign } = ctx;
  let selectedModels = ctx.selectedBlocks?.map(({ model }) => model);

  if (!selectedModels) {
    const [result, ctx] = std.command
      .chain()
      .tryAll(chain => [
        chain.pipe(getTextSelectionCommand),
        chain.pipe(getBlockSelectionsCommand),
        chain.pipe(getImageSelectionsCommand),
      ])
      .pipe(getModelsInSelectionCommand, { types: ['text', 'block', 'image'] })
      .run();
    if (result) {
      selectedModels = ctx.selectedModels;
    }
  }

  if (!selectedModels || selectedModels.length === 0) return false;

  selectedModels.forEach(model => {
    std.store.updateBlock(model, { textAlign });
  });

  const selectionManager = std.host.selection;
  const textSelection = selectionManager.find(TextSelection);
  if (!textSelection) {
    return false;
  }
  selectionManager.setGroup('note', [textSelection]);
  return next();
};
