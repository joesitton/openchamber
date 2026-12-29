export type AnchorSlot = { readonly key: string; readonly height: number; readonly index: number };

export type RowAnchor<S extends AnchorSlot> = { slot: S; offset: number };

export function anchorAtTop<S extends AnchorSlot>(slots: readonly S[], anchor: RowAnchor<S>, topOf: (slot: S) => number): RowAnchor<S> {
    let slot = anchor.slot;
    let top = anchor.offset;
    while (top > 0 && slot.index > 0) {
        const above = slots[slot.index - 1];
        if (above?.index !== slot.index - 1) break;
        slot = above;
        top = topOf(slot);
    }
    return slot === anchor.slot ? anchor : { slot, offset: top };
}

export function anchorAtBottom<S extends AnchorSlot>(slots: readonly S[], anchor: RowAnchor<S>, topOf: (slot: S) => number, viewport: number): RowAnchor<S> {
    let slot = anchor.slot;
    let top = anchor.offset;
    while (top >= viewport && slot.index > 0) {
        const above = slots[slot.index - 1];
        if (above?.index !== slot.index - 1) break;
        slot = above;
        top = topOf(slot);
    }
    for (let below = slots[slot.index + 1]; below?.index === slot.index + 1; below = slots[slot.index + 1]) {
        const belowTop = topOf(below);
        if (belowTop >= viewport) break;
        slot = below;
        top = belowTop;
    }
    return slot === anchor.slot ? anchor : { slot, offset: top };
}

export function anchorAtEdge<S extends AnchorSlot>(slots: readonly S[], anchor: RowAnchor<S>, topOf: (slot: S) => number, bottomEdge: number | null): RowAnchor<S> {
    return bottomEdge === null ? anchorAtTop(slots, anchor, topOf) : anchorAtBottom(slots, anchor, topOf, bottomEdge);
}

export function nearestKeptAnchor<S extends AnchorSlot>(previous: readonly S[], kept: ReadonlySet<string>, anchor: RowAnchor<S>, viewport: number): RowAnchor<S> | null {
    const index = previous.indexOf(anchor.slot);
    let below: RowAnchor<S> | null = null;
    let offset = anchor.offset;
    for (let next = index + 1; next < previous.length && !below; next += 1) {
        offset += Math.max(0, previous[next - 1].height);
        if (kept.has(previous[next].key)) below = { slot: previous[next], offset };
    }
    if (below && below.offset < viewport) return below;
    let above: RowAnchor<S> | null = null;
    offset = anchor.offset;
    for (let back = index - 1; back >= 0 && !above; back -= 1) {
        offset -= Math.max(0, previous[back].height);
        if (kept.has(previous[back].key)) above = { slot: previous[back], offset };
    }
    if (!below || (above && above.offset + above.slot.height > 0)) return above;
    // No kept row was on screen: holding one at its old offset would show rows far from the reader's.
    return { slot: below.slot, offset: viewport / 2 };
}

export function slotOfNode<S>(node: Node | null, list: HTMLElement, slotByCarrier: { get(element: Element): S | undefined }): S | null {
    let element: Element | null = node instanceof Element ? node : node?.parentElement ?? null;
    while (element && element !== list) {
        const slot = slotByCarrier.get(element);
        if (slot) return slot;
        element = element.parentElement;
    }
    return null;
}
