import { renderLightText } from '@blocksuite/affine-inline-preset';
import type { ListBlockModel } from '@blocksuite/affine-model';
import { BLOCK_CHILDREN_CONTAINER_PADDING_LEFT } from '@blocksuite/affine-shared/consts';
import { lightElement, type LightBlockRenderer } from '@blocksuite/std';
import { render } from 'lit';

import { getListIcon } from './utils/get-list-icon.js';

const icons = new Map<string, Element>();

function lightIcon(model: ListBlockModel, deep: number): Node {
  const { type, checked, order } = model.props;
  const key = [type, checked, order, deep, model.store.readonly].join();
  let icon = icons.get(key);
  if (!icon) {
    const place = document.createElement('div');
    render(
      getListIcon(model, true, () => {}, deep),
      place
    );
    icon = place.firstElementChild ?? place;
    icons.set(key, icon);
  }
  return icon.cloneNode(true);
}

/** The markup of `ListBlockComponent` without its components. */
export const renderLightList: LightBlockRenderer<ListBlockModel> = (
  model,
  { std, ancestors, renderChildren }
) => {
  const { type, text, textAlign$, checked, collapsed, order } = model.props;
  // The component gives an old numbered list its number, and folds a list.
  if (collapsed || (type === 'numbered' && !Number.isInteger(order))) {
    return null;
  }

  const content = renderLightText(std, text);
  const children = renderChildren();
  if (!content || !children) return null;

  // Counted here, since asking for a parent searches the whole document.
  const outer = ancestors.findLastIndex(
    ({ flavour }) => flavour !== 'affine:list'
  );
  const deep = ancestors.length - 1 - outer;
  const done = type === 'todo' && checked ? ' affine-list--checked' : '';

  const container = lightElement(
    'div',
    { class: 'affine-list-block-container' },
    { 'text-align': textAlign$?.peek() },
    lightElement(
      'div',
      { class: `affine-list-rich-text-wrapper${done}` },
      {},
      lightIcon(model, deep),
      content
    )
  );
  if (children.length > 0) {
    container.append(
      lightElement(
        'div',
        { class: 'affine-block-children-container' },
        { 'padding-left': `${BLOCK_CHILDREN_CONTAINER_PADDING_LEFT}px` },
        ...children
      )
    );
  }
  return lightElement(
    'div',
    { class: 'affine-list-light', 'data-light-block-id': model.id },
    {},
    lightElement(
      'div',
      { class: 'affine-block-component' },
      { position: 'relative', margin: 'var(--affine-list-margin, 10px 0)' },
      container
    )
  );
};
