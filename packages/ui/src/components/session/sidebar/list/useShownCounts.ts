import React from 'react';

type ShownCounts = Map<string, number>;

export const useShownCounts = (onProject: boolean): readonly [ShownCounts, React.Dispatch<React.SetStateAction<ShownCounts>>] => {
  const everywhere = React.useState<ShownCounts>(() => new Map());
  const inProject = React.useState<ShownCounts>(() => new Map());
  return onProject ? inProject : everywhere;
};
