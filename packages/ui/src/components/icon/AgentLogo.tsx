import React from 'react';

import { useAgentColors } from '@/hooks/useAgentColors';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';
import type { IconName } from './icons';

const LOGOS: ReadonlyMap<string, IconName> = new Map(Object.entries({
  build: 'hammer',
  plan: 'pencil-ruler-2',
  general: 'robot-2',
  explore: 'compass-3',
  'code-reviewer': 'search-eye',
  'review-changes': 'search-eye',
  'review-pr': 'git-pull-request',
  ops: 'pulse',
  researcher: 'book-open',
  verifier: 'shield-check',
  write: 'quill-pen',
  simplify: 'scissors',
} satisfies Record<string, IconName>));
const ANY_OTHER: IconName = 'ai-agent';

export const AgentLogo: React.FC<{ agent: string | undefined; className?: string }> = ({ agent, className }) => {
  const colorOf = useAgentColors();
  return <Icon name={LOGOS.get(agent ?? '') ?? ANY_OTHER} className={cn('size-4 shrink-0', className)} style={{ color: colorOf(agent).color }} />;
};
