import { ColumnMaxWidth, DefaultColumnWidth } from './consts';

export const cleanSelection = () => {
  const selection = window.getSelection();
  if (selection) {
    selection.removeAllRanges();
  }
};

export const compareByOrder = <T extends { order: string }>(
  a: T,
  b: T
): number => (a.order === b.order ? 0 : a.order > b.order ? 1 : -1);

/** The width and background of a cell. */
export const cellStyle = (
  column?: { width?: number; backgroundColor?: string },
  row?: { backgroundColor?: string }
) => ({
  'background-color': column?.backgroundColor ?? row?.backgroundColor,
  'min-width': `${column?.width || DefaultColumnWidth}px`,
  'max-width': `${column?.width || ColumnMaxWidth}px`,
});
