import { agentLabelById } from '@/lib/agentLabel';
import { useI18n } from '@/lib/i18n';
import { selectConfigAgentsForDirectory, useConfigStore } from '@/stores/useConfigStore';
import { sessionReadDirectory } from '@/sync/session-read-directory';
import type { SubagentRow } from './useSubagentRows';

export const useSubagentAgentLabel = (row: SubagentRow) => {
  const { t } = useI18n();
  const directory = sessionReadDirectory(row.child.id, row.child.directory);
  const agents = useConfigStore((state) => selectConfigAgentsForDirectory(state, directory));
  return row.agent ? agentLabelById(agents, row.agent, t) : undefined;
};

export const useSubagentIdentity = (row: SubagentRow) => {
  const agent = useSubagentAgentLabel(row);
  return [agent, [row.modelName, row.effort].filter(Boolean).join(' / ')].filter(Boolean).join(' · ');
};
