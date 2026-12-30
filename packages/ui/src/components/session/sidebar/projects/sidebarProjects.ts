import type { ProjectEntry } from '@/lib/api/types';
import { normalizePath } from '@/lib/pathNormalization';

const toSidebarProject = (project: ProjectEntry, normalizedPath: string) => ({
  id: project.id,
  path: project.path,
  label: project.label,
  normalizedPath,
  icon: project.icon ?? undefined,
  color: project.color ?? undefined,
  iconImage: project.iconImage ?? undefined,
  iconBackground: project.iconBackground ?? undefined,
  addedAt: project.addedAt,
  lastOpenedAt: project.lastOpenedAt,
});

export type SidebarProject = ReturnType<typeof toSidebarProject>;

const sameProject = (left: SidebarProject, right: SidebarProject): boolean => (
  // SAFETY: both records come from toSidebarProject, which always writes the same keys.
  (Object.keys(right) as Array<keyof SidebarProject>).every((key) => Object.is(left[key], right[key]))
);

/**
 * The sidebar's projects, without their fold. Every section is built from this
 * list, so it stays the same array until a project it lists changes.
 */
export const createSidebarProjectsReader = () => {
  let current: SidebarProject[] = [];
  return (projects: readonly ProjectEntry[]): SidebarProject[] => {
    const previousById = new Map(current.map((project) => [project.id, project]));
    const next = projects.flatMap((project) => {
      const normalizedPath = normalizePath(project.path);
      if (!normalizedPath) return [];
      const entry = toSidebarProject(project, normalizedPath);
      const previous = previousById.get(entry.id);
      return [previous && sameProject(previous, entry) ? previous : entry];
    });
    if (next.length !== current.length || next.some((project, index) => project !== current[index])) current = next;
    return current;
  };
};
