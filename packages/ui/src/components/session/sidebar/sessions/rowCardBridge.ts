type Point = { x: number; y: number };
type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

const WHOLE_PIXEL_SLACK = 2;

const within = (p: Point, box: Box): boolean => p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom;

export const isOnWayToCard = (p: Point, lastOnRow: Point | null, row: Box, card: Box): boolean => {
  const cardAfterRow = card.left + card.right > row.left + row.right;
  const edge = cardAfterRow ? card.left : card.right;
  const { top, bottom } = row;
  const gap = cardAfterRow ? { top, bottom, left: row.right, right: edge } : { top, bottom, left: edge, right: row.left };
  if (within(p, gap)) return true;
  if (!lastOnRow || edge === lastOnRow.x) return false;
  const progress = (p.x - lastOnRow.x) / (edge - lastOnRow.x);
  return progress >= 0 && progress <= 1
    && p.y >= lastOnRow.y + (card.top - lastOnRow.y) * progress - WHOLE_PIXEL_SLACK
    && p.y <= lastOnRow.y + (card.bottom - lastOnRow.y) * progress + WHOLE_PIXEL_SLACK;
};

let holds: ((p: Point) => boolean) | null = null;

export const cardHoldsPointer = (event: Event): boolean => (
  holds !== null && event instanceof MouseEvent && holds({ x: event.clientX, y: event.clientY })
);

export const bridgeRowToCard = ({ row, openedBy, getCard, close }: {
  row: Element;
  openedBy: Event;
  getCard: () => Element | null;
  close: () => void;
}): (() => void) => {
  let lastOnRow: Point | null = openedBy instanceof MouseEvent ? { x: openedBy.clientX, y: openedBy.clientY } : null;
  const holdsHere = (p: Point): boolean => {
    const rowBox = row.getBoundingClientRect();
    const cardBox = getCard()?.getBoundingClientRect();
    return within(p, rowBox) || (cardBox !== undefined && (within(p, cardBox) || isOnWayToCard(p, lastOnRow, rowBox, cardBox)));
  };
  const onMove = (event: MouseEvent) => {
    const p = { x: event.clientX, y: event.clientY };
    const cardBox = getCard()?.getBoundingClientRect();
    if (cardBox && within(p, cardBox)) lastOnRow = null;
    else if (within(p, row.getBoundingClientRect())) lastOnRow = p;
    else if (!holdsHere(p)) close();
  };
  const onPress = (event: Event) => {
    if (!(event.target instanceof Node && getCard()?.contains(event.target))) close();
  };
  const page = document.documentElement;
  document.addEventListener('mousemove', onMove, { capture: true, passive: true });
  document.addEventListener('pointerdown', onPress, { capture: true, passive: true });
  page.addEventListener('mouseleave', close);
  holds = holdsHere;
  return () => {
    document.removeEventListener('mousemove', onMove, { capture: true });
    document.removeEventListener('pointerdown', onPress, { capture: true });
    page.removeEventListener('mouseleave', close);
    if (holds === holdsHere) holds = null;
  };
};
