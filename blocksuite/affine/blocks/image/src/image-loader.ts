import { getBlockUpload$ } from '@blocksuite/affine-shared/utils';

import type { ImageBlockComponent } from './image-block';
import { refreshData } from './utils';

/** How far outside the screen pictures are fetched and kept, in screens. */
const NEAR = '200%';
/** So that a quick scroll past many pictures does not fetch them all. */
const LOAD_DELAY = 100;

/**
 * Fetches the picture of an image block when it is near the screen and
 * releases it far away, where the block keeps its height. A picture takes the
 * memory of all its pixels, whatever the size of the file.
 *
 * All pictures are fetched for a print. Only a blob source that has a `url` can
 * do that, so without one a picture is fetched at once and kept.
 */
export class ImageLoader {
  private _near = false;

  private _timer: ReturnType<typeof setTimeout> | undefined;

  private _afterPrint: (() => void) | null = null;

  constructor(private readonly block: ImageBlockComponent) {}

  private get _url() {
    const { model, store } = this.block;
    const { sourceId } = model.props;
    return sourceId ? store.blobSync.url(sourceId) : null;
  }

  private _load() {
    refreshData(this.block)
      .then(() => {
        if (!this._near) this._release();
      })
      .catch(console.error);
  }

  private _release() {
    const { model, resourceController, store } = this.block;
    if (!this._url) return;
    // The only copy of the picture may be the one on screen.
    const upload = getBlockUpload$(store, model.id).peek();
    if (upload && upload.status !== 'uploaded') return;

    // An element that is gone keeps its pixels until the next garbage
    // collection, which knows nothing of their size.
    this.block.querySelector('img')?.removeAttribute('src');
    resourceController.clearUrl();
  }

  private readonly _onIntersect = (entries: IntersectionObserverEntry[]) => {
    const near = entries[entries.length - 1].isIntersecting;
    if (near === this._near) return;

    this._near = near;
    clearTimeout(this._timer);
    if (!near) {
      this._release();
    } else if (!this.block.resourceController.blobUrl$.peek() && this._url) {
      this._timer = setTimeout(() => this._load(), LOAD_DELAY);
    }
  };

  private readonly _onBeforePrint = () => {
    const url = this._url;
    if (!url || this.block.resourceController.blobUrl$.peek()) return;
    this._onAfterPrint();
    this._afterPrint =
      this.block.querySelector('affine-page-image')?.showForPrint(url) ?? null;
  };

  private readonly _onAfterPrint = () => {
    this._afterPrint?.();
    this._afterPrint = null;
  };

  /** The block shows another picture than before, or its first one. */
  sourceChanged() {
    if (this._near || !this._url) this._load();
    else this._release();
  }

  start() {
    const observer = new IntersectionObserver(this._onIntersect, {
      rootMargin: `${NEAR} 0px`,
    });
    observer.observe(this.block);
    window.addEventListener('beforeprint', this._onBeforePrint);
    window.addEventListener('afterprint', this._onAfterPrint);

    return () => {
      observer.disconnect();
      clearTimeout(this._timer);
      this._near = false;
      window.removeEventListener('beforeprint', this._onBeforePrint);
      window.removeEventListener('afterprint', this._onAfterPrint);
      this._onAfterPrint();
    };
  }
}
