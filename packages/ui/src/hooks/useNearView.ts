import React from 'react';

export function useNearView<T extends Element>(margin = '50%'): [React.RefCallback<T>, boolean] {
  const [isNear, setIsNear] = React.useState(!globalThis.IntersectionObserver);
  const ref = React.useCallback((element: T | null) => {
    if (!element || !globalThis.IntersectionObserver) return;
    const observer = new IntersectionObserver((entries) => setIsNear(entries.at(-1)?.isIntersecting === true), { root: element.parentElement, rootMargin: margin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [margin]);
  return [ref, isNear];
}
