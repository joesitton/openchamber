
const FLOATING_COMPOSER_GAP_PX = 80;
const FLOATING_COMPOSER_GROWTH_ALLOWANCE_PX = 88;
const FLOATING_COMPOSER_DEFAULT_HEIGHT = 128;
export const FLOATING_COMPOSER_DEFAULT_TAIL_INSET_PX = FLOATING_COMPOSER_DEFAULT_HEIGHT + FLOATING_COMPOSER_GAP_PX;

const restingHeights = new WeakMap<HTMLElement, number>();
const persistentHeights = new WeakMap<HTMLElement, number>();

const THINKING_BUBBLE_CLEARANCE_PX = 20;

export const resolveComposerTailInset = (restingHeight: number, height: number, buddiesHeight = 0): number => Math.max(
    restingHeight + FLOATING_COMPOSER_GAP_PX,
    height + FLOATING_COMPOSER_GAP_PX - FLOATING_COMPOSER_GROWTH_ALLOWANCE_PX,
    buddiesHeight > 0 ? height + buddiesHeight + THINKING_BUBBLE_CLEARANCE_PX : 0,
);

export const measurePersistentRows = (slot: HTMLElement): number => {
    let total = 0;
    for (const row of slot.querySelectorAll<HTMLElement>('[data-composer-persistent-rows]')) {
        const { height } = row.getBoundingClientRect();
        if (height === 0) continue;
        const { marginTop, marginBottom } = getComputedStyle(row);
        total += height + (parseFloat(marginTop) || 0) + (parseFloat(marginBottom) || 0);
    }
    return Math.round(total);
};

export const recordComposerSlotHeight = (column: HTMLElement, height: number, composer = true, persistentHeight = 0, buddiesHeight = 0) => {
    const persistent = Math.max(0, persistentHeight);
    const previous = restingHeights.get(column);
    if (!composer) {
        if (previous === undefined) return { tailInset: resolveComposerTailInset(FLOATING_COMPOSER_DEFAULT_HEIGHT, height, buddiesHeight), grown: false };
        const effectiveResting = previous + persistent;
        return { tailInset: resolveComposerTailInset(effectiveResting, height, buddiesHeight), grown: height > effectiveResting };
    }
    const baseHeight = Math.max(0, height - persistent);
    const resting = baseHeight > 0 ? Math.min(previous ?? baseHeight, baseHeight) : previous;
    if (resting === undefined) {
        return { tailInset: FLOATING_COMPOSER_DEFAULT_TAIL_INSET_PX, grown: false };
    }
    restingHeights.set(column, resting);
    persistentHeights.set(column, persistent);
    const effectiveResting = resting + persistent;
    return { tailInset: resolveComposerTailInset(effectiveResting, height, buddiesHeight), grown: height > effectiveResting };
};

export const forgetComposerSlot = (column: HTMLElement): void => {
    restingHeights.delete(column);
    persistentHeights.delete(column);
    workingCarry.delete(column);
};

export const composerTailInsetFor = (column: HTMLElement, height: number): number => {
    const resting = restingHeights.get(column);
    const effectiveResting = resting === undefined ? height : resting + (persistentHeights.get(column) ?? 0);
    return resolveComposerTailInset(Math.min(effectiveResting, height), height);
};

const workingCarry = new WeakMap<HTMLElement, number>();

export const workingTailInset = (column: HTMLElement, tailInset: number, height: number, working: boolean): number => {
    const whole = height + FLOATING_COMPOSER_GAP_PX;
    if (!working) {
        workingCarry.delete(column);
        return tailInset;
    }
    const extra = Math.max(0, whole - tailInset);
    const carry = Math.min(workingCarry.get(column) ?? extra, extra);
    workingCarry.set(column, carry);
    return Math.max(tailInset, whole - carry);
};

export const settleWorkingTailInset = (column: HTMLElement): void => {
    if (workingCarry.has(column)) workingCarry.set(column, 0);
};
