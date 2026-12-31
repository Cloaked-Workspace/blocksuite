import { renderLightText } from '@blocksuite/affine-inline-preset';
import type { ParagraphBlockModel } from '@blocksuite/affine-model';
import { BLOCK_CHILDREN_CONTAINER_PADDING_LEFT } from '@blocksuite/affine-shared/consts';
import { lightElement, type LightBlockRenderer } from '@blocksuite/std';

/** The markup of `ParagraphBlockComponent` without its components. */
export const renderLightParagraph: LightBlockRenderer<ParagraphBlockModel> = (
  model,
  { std, renderChildren }
) => {
  const { type$, text, textAlign$, collapsed } = model.props;
  const type = type$.peek();
  // The component of a folded heading hides the blocks under it.
  if (collapsed) return null;

  const content = renderLightText(std, text);
  const children = renderChildren();
  if (!content || !children) return null;
  if (type.startsWith('h')) {
    content.role = 'heading';
    content.ariaLevel = type.slice(1);
  }

  const container = lightElement(
    'div',
    { class: 'affine-paragraph-block-container' },
    { 'text-align': textAlign$?.peek() },
    lightElement(
      'div',
      { class: `affine-paragraph-rich-text-wrapper ${type}` },
      {},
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
    { class: 'affine-paragraph-light', 'data-light-block-id': model.id },
    {},
    lightElement(
      'div',
      { class: 'affine-block-component' },
      {
        position: 'relative',
        margin: 'var(--affine-paragraph-margin, 10px 0)',
      },
      container
    )
  );
};
