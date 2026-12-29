import type React from 'react';

type BarSlideStyle = React.CSSProperties & { '--oc-bar-share': number };

export const barSlideStyle = (share: number, style?: React.CSSProperties): BarSlideStyle => ({
  ...style,
  '--oc-bar-share': Math.min(1, Math.max(0, share)),
});
