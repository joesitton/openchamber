import React from 'react';

export const BuddyName: React.FC<{ name: string }> = ({ name }) => (
  <span aria-hidden className="pointer-events-none absolute inset-x-[calc(var(--size)/-4)] bottom-[calc(var(--row-size,var(--size))*1.5)] flex justify-center px-0.5">
    <span dir="auto" className="truncate typography-micro text-muted-foreground">{name}</span>
  </span>
);
