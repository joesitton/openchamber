import React from 'react';

export const BuddyName: React.FC<{ name: string }> = ({ name }) => (
  <span aria-hidden className="pointer-events-none absolute inset-x-[calc(var(--size)/-4)] bottom-[calc(100%+var(--size)*0.4)] flex justify-center">
    <span dir="auto" className="truncate typography-micro text-muted-foreground">{name}</span>
  </span>
);
