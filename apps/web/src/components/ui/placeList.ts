type Anchor = { top: number; bottom: number; left: number; width: number };
/** `top` and `bottom` limit what is on screen (a phone keyboard takes part of it); `height` is the whole window. */
type View = { width: number; top: number; bottom: number; height: number };

const GAP = 4;
const EDGE = 8;
const TALLEST = 240;
const SHORTEST_BELOW = 160;

// Downwards, unless there is hardly any room there and more above.
const placeList = (anchor: Anchor, view: View, minWidth = 0) => {
  const below = view.bottom - anchor.bottom - GAP - EDGE;
  const above = anchor.top - view.top - GAP - EDGE;
  const up = below < SHORTEST_BELOW && above > below;
  const width = Math.max(anchor.width, minWidth);

  return {
    top: up ? 'auto' : `${anchor.bottom + GAP}px`,
    bottom: up ? `${view.height - anchor.top + GAP}px` : 'auto',
    left: `${Math.max(EDGE, Math.min(anchor.left, view.width - width - EDGE))}px`,
    width: `${width}px`,
    maxHeight: `${Math.max(0, Math.min(TALLEST, up ? above : below))}px`,
  };
};

export { placeList };
