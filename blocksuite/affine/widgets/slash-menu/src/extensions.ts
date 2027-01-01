import { getInlineEditorByModel } from '@blocksuite/affine-rich-text';
import { type Container, createIdentifier } from '@blocksuite/global/di';
import {
  type BlockStdScope,
  ConfigExtensionFactory,
  StdIdentifier,
  TextSelection,
  WidgetViewExtension,
} from '@blocksuite/std';
import {
  type BlockModel,
  Extension,
  type ExtensionType,
} from '@blocksuite/store';
import { literal, unsafeStatic } from 'lit/static-html.js';

import { defaultSlashMenuConfig } from './config';
import { AFFINE_SLASH_MENU_WIDGET } from './consts';
import type {
  SlashMenuActionItem,
  SlashMenuConfig,
  SlashMenuContext,
  SlashMenuItem,
  SlashMenuItemTransform,
} from './types';
import {
  buildSlashMenuItems,
  mergeSlashMenuConfigs,
  transformSlashMenuItems,
} from './utils';

export const SlashMenuOptionsExtension = ConfigExtensionFactory<{
  transformItem?: SlashMenuItemTransform;
}>(AFFINE_SLASH_MENU_WIDGET);

export class SlashMenuExtension extends Extension {
  config: SlashMenuConfig;

  static override setup(di: Container) {
    WidgetViewExtension(
      'affine:page',
      AFFINE_SLASH_MENU_WIDGET,
      literal`${unsafeStatic(AFFINE_SLASH_MENU_WIDGET)}`
    ).setup(di);

    di.add(this, [StdIdentifier]);

    SlashMenuConfigExtension('default', defaultSlashMenuConfig).setup(di);
  }

  constructor(readonly std: BlockStdScope) {
    super();
    this.config = mergeSlashMenuConfigs(
      this.std.provider.getAll(SlashMenuConfigIdentifier)
    );
  }

  /**
   * The items the menu shows for a block, for an application that shows them in
   * a menu of its own. Choose one with `run`.
   */
  getItems(
    context: SlashMenuContext,
    itemTransform?: (item: SlashMenuItem) => SlashMenuItem
  ): SlashMenuItem[] {
    const { items } = this.config;
    const built = buildSlashMenuItems(
      typeof items === 'function' ? items(context) : items,
      context,
      itemTransform
    );
    const transform = this.std.getOptional(
      SlashMenuOptionsExtension.identifier
    )?.transformItem;
    return transform ? transformSlashMenuItems(built, transform) : built;
  }

  /** Whether the menu has nothing to offer at this block. */
  isDisabled(context: SlashMenuContext): boolean {
    return (
      !context.model.text ||
      context.model.store.readonly ||
      (this.config.disableWhen?.(context) ?? false)
    );
  }

  /** Moves the focus to the text of a block that is on the page, at once. */
  placeCaret(model: BlockModel, index = model.text?.length ?? 0) {
    const { std } = this;
    // The browser's caret first: the text field takes its range from it when the
    // selection changes, and actions that write text ask the field at once.
    const selection = std.selection.create(TextSelection, {
      from: {
        blockId: model.id,
        index: Math.min(index, model.text?.length ?? 0),
        length: 0,
      },
      to: null,
    });
    std.host.focus({ preventScroll: true });
    std.event.active = true;
    std.range.syncTextSelectionToRange(selection);
    std.selection.setGroup('note', [selection]);
  }

  /**
   * Does what the item does, with the caret at `index` of the block's text. The
   * menu does not have to be open, nor the editor to have the focus.
   *
   * It is done at once when the block is on the page, so that a browser still
   * lets a press on a button open a file picker.
   */
  async run(
    item: SlashMenuActionItem,
    context: SlashMenuContext,
    index = context.model.text?.length ?? 0
  ): Promise<void> {
    const { std, model } = context;
    if (!getInlineEditorByModel(std, model)) {
      await std.host.updateComplete;
      await std.view.getBlock(model.id)?.updateComplete;
      await getInlineEditorByModel(std, model)?.waitForUpdate();
    }
    if (this.isDisabled(context) || !std.store.getBlock(model.id)) return;

    this.placeCaret(model, index);
    item.action(context);
  }
}

export const SlashMenuConfigIdentifier = createIdentifier<SlashMenuConfig>(
  `${AFFINE_SLASH_MENU_WIDGET}-config`
);

export function SlashMenuConfigExtension(
  id: string,
  config: SlashMenuConfig
): ExtensionType {
  return {
    setup: di => {
      di.addImpl(SlashMenuConfigIdentifier(id), config);
    },
  };
}
