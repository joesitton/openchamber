import React from 'react';

export const ContextSectionTitle: React.FC<{ children: React.ReactNode; end?: React.ReactNode }> = ({ children, end }) => (
  <div className="mb-1.5 mt-5 flex items-center justify-between gap-3 typography-micro text-muted-foreground">
    <span>{children}</span>
    {end}
  </div>
);
