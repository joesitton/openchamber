import React from 'react';
import { sessionTreeRowPaddingLeft } from './sessionTreeGeometry';

export const RowGutter: React.FC<{ depth: number; children: React.ReactNode }> = ({ depth, children }) => (
  <span className="absolute top-1.5 inline-flex h-5 items-center" style={{ insetInlineStart: sessionTreeRowPaddingLeft(depth) }}>{children}</span>
);
