export const isTypingHeldElsewhere = (): boolean => (
    Boolean(document.activeElement?.closest('[data-holds-typing]'))
);
