export const MIN_SHIFT_PX = 0.02;

export class ExactScroll {
    private readonly scroller: () => HTMLElement;
    private readonly content: () => HTMLElement;
    private fraction = 0;

    constructor(scroller: () => HTMLElement, content: () => HTMLElement) {
        this.scroller = scroller;
        this.content = content;
    }

    moveTo(top: number): boolean {
        const scroller = this.scroller();
        const before = scroller.scrollTop;
        const target = top - this.fraction;
        scroller.scrollTop = target;
        const landed = scroller.scrollTop;
        const dropped = landed - target;
        const stoppedAtEdge = Math.abs(dropped) >= 1;
        this.setFraction(stoppedAtEdge ? 0 : dropped);
        return landed !== before;
    }

    clear(): void {
        this.setFraction(0);
    }

    private setFraction(fraction: number): void {
        if (fraction === this.fraction) return;
        this.fraction = fraction;
        this.content().style.top = fraction === 0 ? '' : `${fraction}px`;
    }
}
