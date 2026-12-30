import React from 'react';
import type { ProjectEntry } from '@/lib/api/types';
import { nodeIdOfLocation } from '@/lib/locations/location';
import { useNodesStore, type NodeMark } from '@/lib/locations/nodes-store';
import type { Session } from '@/lib/opencode/model';
import { normalizePath } from '@/lib/pathNormalization';
import { resolveProjectColor } from '@/lib/projectMeta';
import { resolveProjectForSessionDirectory } from '@/lib/projectResolution';
import { spaceProjectDirectoryIn, useSpacesStore } from '@/lib/spaces/spaces-store';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';

const basename = (path: string): string => {
  const trimmed = path.replace(/\/+$/, '');
  return trimmed.slice(trimmed.lastIndexOf('/') + 1) || trimmed;
};

const projectLabel = (project: ProjectEntry | null, directory: string): string => (
  project ? project.label?.trim() || basename(project.path) : basename(directory)
);

const hubDirectoryOf = (nodes: ReadonlyMap<string, NodeMark>, directory: string): string => {
  const nodeId = nodeIdOfLocation(directory);
  if (!nodeId) return directory;
  const normalized = normalizePath(directory) ?? directory;
  const checkout = nodes.get(nodeId)?.projects.find((project) => {
    const root = normalizePath(project.directory);
    return root !== null && (normalized === root || normalized.startsWith(`${root}/`));
  });
  return checkout?.hubProjectDirectory ?? directory;
};

export function useSessionPlace() {
  const projects = useProjectsStore((state) => state.projects);
  const worktreesByProject = useSessionUIStore((state) => state.availableWorktreesByProject);
  const spaceMarks = useSpacesStore((state) => state.spaces);
  const spacesJourney = useSpacesStore((state) => state.journey);
  const machineNodes = useNodesStore((state) => state.nodes);
  const machineOf = React.useCallback((session: Session): string | null => {
    const nodeId = nodeIdOfLocation(resolveGlobalSessionDirectory(session) ?? session.directory);
    return nodeId ? machineNodes.get(nodeId)?.name || null : null;
  }, [machineNodes]);
  const projectOf = React.useCallback((session: Session) => {
    const directory = resolveGlobalSessionDirectory(session) ?? session.directory;
    const spaceProject = spaceProjectDirectoryIn({ spaces: spaceMarks, journey: spacesJourney }, directory);
    const project = resolveProjectForSessionDirectory(projects, worktreesByProject, hubDirectoryOf(machineNodes, directory), spaceProject);
    return { label: projectLabel(project, directory), color: resolveProjectColor(project?.color) };
  }, [machineNodes, projects, spaceMarks, spacesJourney, worktreesByProject]);
  return { machineOf, projectOf };
}
