import { useI18n, type I18nKey } from '@/lib/i18n';
import type { ShellKind } from './contextParts';

const SHELL_KIND_KEYS = {
  read: 'contextComposition.part.read',
  checks: 'contextComposition.part.checks',
  database: 'contextComposition.part.database',
  other: 'contextComposition.category.other',
} as const satisfies Record<Exclude<ShellKind, 'git'>, I18nKey>;

export const useShellKindLabel = () => {
  const { t } = useI18n();
  return (kind: ShellKind): string => (kind === 'git' ? 'Git' : t(SHELL_KIND_KEYS[kind]));
};
