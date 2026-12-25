import type { ReactNode } from 'react';
import { React } from '../react';
import { m as reactDom } from '../vendor/react-foundation.js';

export const SIDE_TRACK_RECT = 'woods:side-preview-rect';
export const SIDE_TRACK_LEAVE = 'woods:side-preview-leave';
const { createPortal } = reactDom() as typeof import('react-dom');
const PREVIEW_WIDTH = 260;
const PREVIEW_EDGE_GAP = 21;
const PREVIEW_OFFSET = 'calc(100% + ' + PREVIEW_EDGE_GAP + 'px)';

type Side = 'left' | 'right';
interface TrackInfo {
  title: string;
  artist?: string;
  lyric?: string;
}

function SideTrackCard({ anchor, owner, side, reduced, title, artist, lyric, artwork }: TrackInfo & {
  anchor: HTMLElement; owner: HTMLElement; side: Side; reduced: boolean; artwork: ReactNode;
}) {
  const card = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const node = card.current;
    if (!node) return;
    const reservePaint = (width?: number, rect?: DOMRect) => {
      if (width === undefined) {
        if (node.dataset.previewWidth === undefined) return;
        delete node.dataset.previewWidth;
      } else {
        const next = String(width);
        if (node.dataset.previewWidth === next) return;
        node.dataset.previewWidth = next;
      }
      window.dispatchEvent(new CustomEvent(SIDE_TRACK_RECT, { detail: { owner, rect } }));
    };
    const place = () => {
      const pill = owner.getBoundingClientRect();
      const sx = pill.width / owner.offsetWidth, sy = pill.height / owner.offsetHeight;
      if (!(sx > 0 && sy > 0 && Number.isFinite(sx) && Number.isFinite(sy))) {
        reservePaint(undefined, pill);
        return;
      }
      const space = side === 'left' ? window.innerWidth - pill.right : pill.left;
      const width = Math.min(PREVIEW_WIDTH, Math.floor((space - 12) / sx - PREVIEW_EDGE_GAP));
      const top = Math.max(12, pill.top - 9 * sy);
      const bottom = Math.min(window.innerHeight - 12, pill.bottom + 9 * sy);
      if (width < 124 || bottom - top < 48 * sy) {
        reservePaint(undefined, pill);
        return;
      }
      node.style.width = width + 'px';
      node.style.maxHeight = (bottom - top) / sy + 'px';
      const height = node.getBoundingClientRect().height;
      const art = anchor.getBoundingClientRect();
      const centered = art.top + (art.height - height) / 2;
      const y = Math.max(top, Math.min(centered, bottom - height));
      node.style.top = (y - pill.top) / sy + 'px';
      reservePaint(Math.ceil((width + PREVIEW_EDGE_GAP + 13) * sx), pill);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(owner);
    observer.observe(anchor);
    observer.observe(node);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      reservePaint();
    };
  }, [anchor, owner, side]);

  return <div ref={card} data-side-track-preview={side} data-reduced={reduced || undefined}
    className="wi-side-track-preview" aria-hidden="true"
    style={side === 'left' ? { left: PREVIEW_OFFSET } : { right: PREVIEW_OFFSET }}>
    <div className="wi-side-preview-main">
      <span className="wi-side-preview-art">{artwork}</span>
      <div className="wi-side-preview-text">
        <div data-side-track-title dir="auto">{title}</div>
        {artist && <div data-side-track-artist dir="auto">{artist}</div>}
      </div>
    </div>
    {lyric && <div className="wi-side-preview-lyric" data-side-track-lyric dir="auto">{lyric}</div>}
  </div>;
}

export function SideTrackIdentity({ title, artist, lyric, side, reduced, showCaption, enabled,
  artwork, largeArtwork, onHoverChange }: TrackInfo & {
  side: Side; reduced: boolean; showCaption: boolean; enabled: boolean;
  artwork: ReactNode; largeArtwork: ReactNode;
  onHoverChange: (id: string, hovered: boolean) => void;
}) {
  const id = React.useId();
  const art = React.useRef<HTMLDivElement>(null);
  const caption = React.useRef<HTMLDivElement>(null);
  const pending = React.useRef<number>();
  const [target, setTarget] = React.useState<{ anchor: HTMLElement; owner: HTMLElement; host: HTMLElement } | null>(null);
  const cancel = React.useCallback(() => {
    window.clearTimeout(pending.current);
    pending.current = undefined;
    onHoverChange(id, false);
  }, [id, onHoverChange]);
  const dismiss = React.useCallback(() => {
    cancel();
    setTarget(null);
  }, [cancel]);
  React.useLayoutEffect(() => {
    dismiss();
    return cancel;
  }, [side, enabled, dismiss, cancel]);
  React.useEffect(() => {
    const esc = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    window.addEventListener('blur', dismiss);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('blur', dismiss);
      window.removeEventListener('keydown', esc);
    };
  }, [dismiss]);

  // There is room for a short caption on the rail. Use the card for text
  // that would only leave a few visible characters at this width.
  const captionTitle = lyric || title;
  const captionArtist = lyric ? undefined : artist;
  React.useLayoutEffect(() => {
    const node = caption.current;
    if (!node) return;
    const measure = () => {
      for (const line of node.children) {
        line.toggleAttribute('data-fits', line.scrollWidth <= line.clientWidth);
      }
    };
    measure();
    document.fonts?.addEventListener('loadingdone', measure);
    return () => document.fonts?.removeEventListener('loadingdone', measure);
  }, [showCaption, captionTitle, captionArtist]);

  const show = (pointer: boolean) => {
    if (!enabled) return;
    if (pointer) onHoverChange(id, true);
    if (target || pending.current !== undefined) return;
    pending.current = window.setTimeout(() => {
      pending.current = undefined;
      const anchor = art.current;
      const owner = anchor?.closest<HTMLElement>('[data-island]');
      const host = owner?.querySelector<HTMLElement>(':scope > [data-side-track-layer]');
      if (anchor && owner && host) setTarget({ anchor, owner, host });
    }, pointer ? 210 : 0);
  };
  return <div className="wi-side-track-identity"
    onPointerEnter={event => { if (event.pointerType !== 'touch' && event.buttons === 0) show(true); }}
    onPointerLeave={event => {
      const pill = event.currentTarget.closest('[data-island]');
      dismiss();
      if (enabled && event.relatedTarget instanceof Element && pill?.contains(event.relatedTarget)) {
        window.dispatchEvent(new Event(SIDE_TRACK_LEAVE));
      }
    }} onPointerDown={dismiss} onPointerCancel={dismiss}
    onFocus={() => show(false)} onBlur={dismiss}>
    <div ref={art} className="wi-side-track-art" tabIndex={enabled ? 0 : undefined}
      role="img" aria-label={[title, artist, lyric].filter(Boolean).join(' · ')}>
      {artwork}
    </div>
    {showCaption && <div ref={caption} className="wi-side-track-label" aria-hidden="true">
      <span dir="auto">{captionTitle}</span>
      {captionArtist && <small dir="auto">{captionArtist}</small>}
    </div>}
    {enabled && target && createPortal(<SideTrackCard {...target} side={side} reduced={reduced}
      title={title} artist={artist} lyric={lyric} artwork={largeArtwork} />, target.host)}
  </div>;
}
