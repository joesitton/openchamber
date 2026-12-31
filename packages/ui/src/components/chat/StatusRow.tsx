import React from "react";
import { useChatSessionSelection } from './chatColumnSession';
import { WorkingPlaceholder } from "./message/parts/WorkingPlaceholder";
import { BackgroundWorkButton } from "./components/BackgroundWorkButton";
import type { AgentStatus } from "@/lib/agentStatus";


const STATUS_ROW_CONTAINER_STYLE = { containerType: "inline-size" as const, containerName: "status-row" };

interface StatusRowProps {
  isWorking?: boolean;
  status?: AgentStatus | null;
  isGenericStatus?: boolean;
  isWaitingForPermission?: boolean;
  abortActive?: boolean;
  retryInfo?: { attempt?: number; next?: number; resetsAt?: number } | null;
  agentName?: string;
  modelName?: string | null;
  providerId?: string | null;
  onBackground?: () => void;
  besidePet?: boolean;
}

export const StatusRow: React.FC<StatusRowProps> = ({
  isWorking = false,
  status = null,
  isGenericStatus,
  isWaitingForPermission,
  abortActive,
  retryInfo,
  agentName,
  modelName,
  providerId,
  onBackground,
  besidePet = false,
}) => {
  const currentSessionId = useChatSessionSelection().sessionId;

  const shouldRenderPlaceholder = !abortActive;
  const hasContent = isWorking;
  const isTextHidden = besidePet && !retryInfo;

  if (!hasContent) {
    return null;
  }

  return (
    <div style={STATUS_ROW_CONTAINER_STYLE}>
      <div
        data-status-pill
        className={isTextHidden ? 'sr-only' : 'oc-surface-floating inline-flex w-max max-w-full items-center gap-2 h-7 ps-1.5 pe-2 whitespace-nowrap rounded-full [corner-shape:round]'}
      >
        <div className="flex items-center min-w-0 overflow-x-clip">
          {shouldRenderPlaceholder ? (
            <WorkingPlaceholder
              key={currentSessionId ?? "no-session"}
              isWorking={isWorking}
              status={status}
              isGenericStatus={isGenericStatus}
              isWaitingForPermission={isWaitingForPermission}
              retryInfo={retryInfo}
              agentName={agentName}
              modelName={modelName}
              providerId={providerId}
              isTextHidden={isTextHidden}
            />
          ) : null}
        </div>
        {onBackground ? <BackgroundWorkButton onClick={onBackground} className="h-6 w-6 -me-1.5" /> : null}
      </div>
    </div>
  );
};
