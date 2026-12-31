import React from 'react';

import { isChatDirectoryPath } from '@/lib/chatDirectories';
import { WorkStatusGoalSection } from './WorkStatusGoalSection';
import { WorkStatusSettleKeyContext } from './settleContext';
import { WorkStatusRepositorySection } from './WorkStatusRepositorySection';
import { WorkStatusUsageSection } from './WorkStatusUsageSection';
import { WorkStatusTelemetrySection } from './WorkStatusTelemetrySection';
import { WorkStatusSubagentsSection } from './WorkStatusSubagentsSection';
import { WorkStatusWorkflowsSection } from './WorkStatusWorkflowsSection';
import { WorkStatusTasksSection } from './WorkStatusTasksSection';
import { WorkStatusMcpSection } from './WorkStatusMcpSection';
import { WorkStatusPinnedSection } from './WorkStatusPinnedSection';
import { WorkStatusContextSection } from './WorkStatusContextSection';
import { WorkStatusContextUsageSection } from './WorkStatusContextUsageSection';
import { WorkStatusRecapSection } from './WorkStatusRecapSection';
import { WorkStatusExtensionSection } from './WorkStatusExtensionSection';
import { useSessionRecordDemand } from '@/sync/use-sync';
import { GuestMachine } from '@/lib/guests/GuestMachine';
import { nodeIdOfLocation } from '@/lib/locations/location';
import { isExtensionSectionId, isWorkStatusSectionVisible, type WorkStatusSectionId } from './sections';
import type { WorkStatusSectionLayout } from './useWorkStatusSectionLayout';

export const WorkStatusSectionList: React.FC<{
  sessionId: string | null;
  directory: string | null;
  layout: WorkStatusSectionLayout;
  visible?: boolean;
}> = ({ sessionId, directory, layout, visible = true }) => {
  const { extensionSections, sectionOrder, hiddenSections } = layout;
  const sectionVisible = (id: Parameters<typeof isWorkStatusSectionVisible>[1]) => isWorkStatusSectionVisible(hiddenSections, id);
  useSessionRecordDemand(sessionId, visible && sectionVisible('contextSources'));

  const sections = {
    session: <WorkStatusGoalSection sessionId={sessionId} directory={directory} />,
    repository: isChatDirectoryPath(directory) ? null : <WorkStatusRepositorySection sessionId={sessionId} directory={directory} />,
    context: <WorkStatusContextUsageSection sessionId={sessionId} directory={directory} visible={visible} />,
    recap: <WorkStatusRecapSection sessionId={sessionId} directory={directory} />,
    usage: <GuestMachine nodeId={nodeIdOfLocation(directory)}><WorkStatusUsageSection visible={visible} directory={directory} /></GuestMachine>,
    telemetry: <WorkStatusTelemetrySection sessionId={sessionId} directory={directory} />,
    subagents: <WorkStatusSubagentsSection sessionId={sessionId} directory={directory} />,
    tasks: <WorkStatusTasksSection sessionId={sessionId} directory={directory} />,
    workflows: <WorkStatusWorkflowsSection sessionId={sessionId} directory={directory} />,
    mcp: <WorkStatusMcpSection sessionId={sessionId} directory={directory} />,
    pinned: <WorkStatusPinnedSection sessionId={sessionId} directory={directory} />,
    contextSources: <WorkStatusContextSection sessionId={sessionId} directory={directory} visible={visible} />,
  } satisfies Record<WorkStatusSectionId, React.ReactNode>;

  return (
    <WorkStatusSettleKeyContext.Provider value={visible ? sessionId ?? '' : null}>
      {sectionOrder.map((id) => {
        if (!sectionVisible(id)) return null;
        if (isExtensionSectionId(id)) {
          const guest = extensionSections.byId.get(id);
          if (!guest) return null;
          return <WorkStatusExtensionSection key={id} guest={guest} directory={directory} sessionId={sessionId} />;
        }
        return <React.Fragment key={id}>{sections[id]}</React.Fragment>;
      })}
    </WorkStatusSettleKeyContext.Provider>
  );
};
