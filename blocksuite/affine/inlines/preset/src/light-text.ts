import { affineTextStyles } from '@blocksuite/affine-shared/styles';
import type { AffineTextAttributes } from '@blocksuite/affine-shared/types';
import { normalizeUrl } from '@blocksuite/affine-shared/utils';
import {
  type BlockStdScope,
  LIGHT_EMPTY_LINE,
  LIGHT_LINE_ATTR,
  LIGHT_TEXT_ATTR,
  lightElement,
} from '@blocksuite/std';
import type { DeltaInsert, Text } from '@blocksuite/store';

import { DefaultInlineManagerExtension } from './default-inline-manager.js';

/** The formats that need nothing but markup. */
const PLAIN_ATTRIBUTES = new Set<string>([
  'bold',
  'italic',
  'underline',
  'strike',
  'code',
  'background',
  'color',
  'link',
] satisfies (keyof AffineTextAttributes)[]);

function lightInsert(insert: string, attributes: AffineTextAttributes = {}) {
  const { link, code } = attributes;
  const style = affineTextStyles(attributes);
  if (!link) {
    if (code) return lightElement('code', {}, style, insert);
    // Most text has no format at all, and then it needs no element either.
    return Object.keys(attributes).length > 0
      ? lightElement('span', {}, style, insert)
      : insert;
  }

  const linkStyle = {
    color: 'var(--affine-link-color)',
    fill: 'var(--affine-link-color)',
    cursor: 'pointer',
  };
  const anchor = lightElement(
    'a',
    {
      // Empty for a scheme that is not allowed.
      href: normalizeUrl(link) || undefined,
      rel: 'noopener noreferrer',
      target: '_blank',
    },
    code ? linkStyle : affineTextStyles(attributes, linkStyle),
    insert
  );
  return code ? lightElement('code', {}, style, anchor) : anchor;
}

/**
 * A text drawn without an inline editor, for a light block. Null when the text
 * holds something that needs its component, such as a mention or a formula.
 */
export function renderLightText(
  std: BlockStdScope,
  text: Text | undefined
): HTMLElement | null {
  const { embedChecker } = std.get(DefaultInlineManagerExtension.identifier);
  const deltas: DeltaInsert<AffineTextAttributes>[] =
    text?.yText.toDelta() ?? [];

  const lines: { length: number; parts: (Node | string)[] }[] = [
    { length: 0, parts: [] },
  ];
  for (const delta of deltas) {
    const { insert, attributes } = delta;
    if (
      typeof insert !== 'string' ||
      embedChecker(delta) ||
      Object.entries(attributes ?? {}).some(
        ([key, value]) => value && !PLAIN_ATTRIBUTES.has(key)
      )
    ) {
      return null;
    }
    insert.split('\n').forEach((part, index) => {
      if (index > 0) lines.push({ length: 0, parts: [] });
      if (part === '') return;
      const line = lines[lines.length - 1];
      line.length += part.length;
      line.parts.push(lightInsert(part, attributes));
    });
  }

  return lightElement(
    'div',
    { class: 'affine-light-text', [LIGHT_TEXT_ATTR]: '' },
    {},
    ...lines.map(({ length, parts }) =>
      lightElement(
        'div',
        { [LIGHT_LINE_ATTR]: `${length}` },
        {},
        lightElement(
          'div',
          {},
          {},
          ...(length === 0 ? [LIGHT_EMPTY_LINE] : parts)
        )
      )
    )
  );
}
