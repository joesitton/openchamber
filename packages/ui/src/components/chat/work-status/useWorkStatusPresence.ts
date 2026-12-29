import React from 'react';

const UNREPORTED = { count: 0, waiting: true };

export const useWorkStatusPresence = (mounted: boolean) => {
  const [presence, setPresence] = React.useState(UNREPORTED);
  const [heldHasCards, setHeldHasCards] = React.useState(true);
  const hasCards = !mounted || presence.count > 0 || (presence.waiting && heldHasCards);
  if (!mounted && presence !== UNREPORTED) setPresence(UNREPORTED);
  if (heldHasCards !== hasCards) setHeldHasCards(hasCards);

  const onPresenceChange = React.useCallback((count: number, waiting: boolean) => {
    setPresence((current) => (current.count === count && current.waiting === waiting ? current : { count, waiting }));
  }, []);

  return { hasCards, onPresenceChange };
};
