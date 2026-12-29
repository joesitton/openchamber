import React from 'react';

export function useKeptState<T>(kept: React.RefObject<T>) {
  const [value, setValue] = React.useState(() => kept.current);
  React.useLayoutEffect(() => {
    kept.current = value;
  }, [kept, value]);
  return [value, setValue] as const;
}
