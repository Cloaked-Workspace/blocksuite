import {
  type BlockSelection,
  type Command,
  LIGHT_BLOCK_ID_ATTR,
  type SurfaceSelection,
  type TextSelection,
} from '@blocksuite/std';
import type { BlockModel, RoleType } from '@blocksuite/store';

import type { ImageSelection } from '../../selection/index.js';
import { getSelectedBlocksCommand } from '../block-crud/get-selected-blocks';
import {
  getBlockSelectionsCommand,
  getImageSelectionsCommand,
  getSurfaceSelectionCommand,
  getTextSelectionCommand,
} from '../selection';

/**
 * The models of the blocks `getSelectedBlocksCommand` finds, without asking for
 * their components: in a long document most blocks have none, see `LightBlocks`
 * in std. Takes the same selections, and like it does not go on when there is
 * nothing selected.
 */
export const getModelsInSelectionCommand: Command<
  {
    currentTextSelection?: TextSelection;
    currentBlockSelections?: BlockSelection[];
    currentImageSelections?: ImageSelection[];
    currentSurfaceSelection?: SurfaceSelection;
    textSelection?: TextSelection;
    blockSelections?: BlockSelection[];
    imageSelections?: ImageSelection[];
    surfaceSelection?: SurfaceSelection;
    types?: Array<'image' | 'text' | 'block' | 'surface'>;
    roles?: RoleType[];
    mode?: 'all' | 'flat' | 'highest';
  },
  {
    selectedModels: BlockModel[];
  }
> = (ctx, next) => {
  const {
    std: { range, store, view, host },
    types = ['block', 'text', 'image', 'surface'],
    roles = ['content'],
    mode = 'flat',
  } = ctx;
  const found = new Set<BlockModel>();

  const textSelection = ctx.textSelection ?? ctx.currentTextSelection;
  if (types.includes('text') && textSelection) {
    const nativeRange = range.textSelectionToRange(textSelection);
    if (!nativeRange) return;
    range
      .getSelectedModelsByRange(nativeRange, {
        match: model => roles.includes(model.role),
        mode,
      })
      .forEach(model => found.add(model));
  }

  const blockSelections = ctx.blockSelections ?? ctx.currentBlockSelections;
  const imageSelections = ctx.imageSelections ?? ctx.currentImageSelections;
  const surfaceSelection = ctx.surfaceSelection ?? ctx.currentSurfaceSelection;
  const blockIds = types.includes('block')
    ? (blockSelections ?? []).map(({ blockId }) => blockId)
    : [];
  const otherIds = [
    ...(types.includes('image')
      ? (imageSelections ?? []).map(({ blockId }) => blockId)
      : []),
    ...(types.includes('surface') ? (surfaceSelection?.elements ?? []) : []),
  ];

  if (blockIds.length > 0 || otherIds.length > 0) {
    const light = new Set(
      Array.from(host.querySelectorAll(`[${LIGHT_BLOCK_ID_ATTR}]`), element =>
        element.getAttribute(LIGHT_BLOCK_ID_ATTR)
      )
    );
    const shown = (id: string) => light.has(id) || !!view.peekBlock(id);
    const add = (id: string) => {
      const model = shown(id) ? store.getBlock(id)?.model : undefined;
      if (model) found.add(model);
      return model;
    };
    const addInside = (model: BlockModel) => {
      for (const child of model.children) {
        if (!shown(child.id)) continue;
        if (roles.includes(child.role)) found.add(child);
        addInside(child);
      }
    };
    for (const id of blockIds) {
      const model = add(id);
      if (model && mode !== 'highest') addInside(model);
    }
    otherIds.forEach(add);
  }

  if (found.size === 0) return;
  if (found.size === 1) return next({ selectedModels: [...found] });

  const selectedModels: BlockModel[] = [];
  const visit = (model: BlockModel) => {
    if (found.delete(model)) selectedModels.push(model);
    model.children.forEach(visit);
  };
  if (store.root) visit(store.root);
  next({ selectedModels: [...selectedModels, ...found] });
};

/**
 * Retrieves the selected models based on the provided selection types and mode.
 *
 * @param ctx - The command context, which includes the types of selections to be retrieved and the mode of the selection.
 * @param ctx.types - The selection types to be retrieved. Can be an array of 'block', 'text', 'image', or 'surface'.
 * @param ctx.mode - The mode of the selection. Can be 'all', 'flat', or 'highest'.
 * @example
 * // Assuming `commandContext` is an instance of the command context
 * getSelectedModelsCommand(commandContext, (result) => {
 *   console.log(result.selectedModels);
 * });
 *
 * // Example selection:
 * // aaa
 * //   b[bb
 * //     ccc
 * // ddd
 * //   ee]e
 *
 * // all mode: [aaa, bbb, ccc, ddd, eee]
 * // flat mode: [bbb, ccc, ddd, eee]
 * // highest mode: [bbb, ddd]
 *
 * // The match function will be evaluated before filtering using mode
 * @param next - The next function to be called.
 * @returns An object containing the selected models as an array of BlockModel instances.
 */
export const getSelectedModelsCommand: Command<
  {
    types?: Array<'image' | 'text' | 'block' | 'surface'>;
    mode?: 'all' | 'flat' | 'highest';
  },
  {
    selectedModels: BlockModel[];
  }
> = (ctx, next) => {
  const types = ctx.types ?? ['block', 'text', 'image', 'surface'];
  const mode = ctx.mode ?? 'flat';
  const selectedModels: BlockModel[] = [];
  const selected = ctx.std.command
    .chain()
    .tryAll(chain => [
      chain.pipe(getTextSelectionCommand),
      chain.pipe(getBlockSelectionsCommand),
      chain.pipe(getImageSelectionsCommand),
      chain.pipe(getSurfaceSelectionCommand),
    ]);
  if (mode === 'all') {
    // Goes up to the root as well, a peculiarity its users depend on.
    selected
      .pipe(getSelectedBlocksCommand, { types, mode })
      .pipe(ctx => {
        selectedModels.push(...ctx.selectedBlocks.map(el => el.model));
      })
      .run();
  } else {
    selected
      .pipe(getModelsInSelectionCommand, { types, mode })
      .pipe(ctx => {
        selectedModels.push(...ctx.selectedModels);
      })
      .run();
  }

  next({ selectedModels });
};
