import { renderLightText } from '@blocksuite/affine-inline-preset';
import type { TableBlockModel } from '@blocksuite/affine-model';
import { lightElement, type LightBlockRenderer } from '@blocksuite/std';
import {
  RANGE_QUERY_EXCLUDE_ATTR,
  RANGE_SYNC_EXCLUDE_ATTR,
} from '@blocksuite/std/inline';

import {
  rowStyle,
  table,
  tableContainer,
  tableWrapper,
} from './table-block-css';
import { cellContainerStyle } from './table-cell-css';
import { TableDataManager } from './table-data-manager';
import { cellStyle } from './utils';

/** The markup of `TableBlockComponent` without its components. */
export const renderLightTable: LightBlockRenderer<TableBlockModel> = (
  model,
  { std }
) => {
  const data = new TableDataManager(model);
  const body = lightElement('tbody', { class: table });

  for (const row of data.rows$.peek()) {
    const line = lightElement('tr', { class: rowStyle });
    for (const column of data.columns$.peek()) {
      const text = data.getCell(row.rowId, column.columnId)?.text;
      const content = text ? renderLightText(std, text) : '';
      if (content === null) return null;
      line.append(
        lightElement(
          'td',
          { class: cellContainerStyle },
          cellStyle(column, row),
          lightElement(
            'div',
            {},
            { 'min-height': '22px', padding: '8px 12px' },
            content
          )
        )
      );
    }
    body.append(line);
  }

  const align = model.props.textAlign$?.peek();
  return lightElement(
    'div',
    {
      class: 'affine-table-light',
      'data-light-block-id': model.id,
      [RANGE_QUERY_EXCLUDE_ATTR]: 'true',
      [RANGE_SYNC_EXCLUDE_ATTR]: 'true',
    },
    { position: 'relative' },
    lightElement(
      'div',
      { class: 'affine-block-component' },
      { position: 'relative' },
      lightElement(
        'div',
        { class: tableContainer, contenteditable: 'false' },
        { position: 'relative', 'margin-left': '-10px' },
        lightElement(
          'div',
          {},
          {
            'margin-left': !align || align === 'left' ? undefined : 'auto',
            'margin-right': !align || align === 'right' ? undefined : 'auto',
            width: 'max-content',
          },
          lightElement('table', { class: tableWrapper }, {}, body)
        )
      )
    )
  );
};
