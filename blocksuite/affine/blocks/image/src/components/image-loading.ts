import type { ResolvedStateInfo } from '@blocksuite/affine-components/resource';
import { unsafeCSSVarV2 } from '@blocksuite/affine-shared/theme';
import { css, html, nothing } from 'lit';

export const imageUploadingStyles = css`
  .affine-image-uploading {
    display: flex;
    align-items: center;
    gap: 8px;
    position: absolute;
    top: 8px;
    left: 8px;
    padding: 4px 12px;
    border-radius: 8px;
    white-space: nowrap;
    pointer-events: none;
    color: ${unsafeCSSVarV2('text/primary')};
    background: ${unsafeCSSVarV2('layer/background/overlayPanel')};
    box-shadow: var(--affine-shadow-1);
    font-family: var(--affine-font-family);
    font-size: var(--affine-font-sm);
    line-height: 22px;
  }

  .affine-image-uploading > svg {
    flex-shrink: 0;
    font-size: 16px;
  }
`;

/** What is shown on top of the image while it is uploaded or downloaded. */
export function renderImageLoading({
  loading,
  state,
  icon,
  title,
}: ResolvedStateInfo) {
  if (state === 'uploading') {
    return html`<div class="affine-image-uploading" role="status">
      ${icon}<span>${title}</span>
    </div>`;
  }

  return loading ? html`<div class="loading">${icon}</div>` : nothing;
}
