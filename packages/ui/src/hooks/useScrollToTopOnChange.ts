import React from 'react';

export const useScrollToTopOnChange = (scrollerRef: React.RefObject<HTMLElement | null>, shown: string | null): void => {
  const shownRef = React.useRef(shown);
  React.useLayoutEffect(() => {
    if (shownRef.current === shown) return;
    shownRef.current = shown;
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [scrollerRef, shown]);
};
