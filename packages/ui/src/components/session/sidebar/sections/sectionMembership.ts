import {
  DEFAULT_PIN_LIST,
  hasSidebarSectionConditions,
  matchesSidebarSectionFilter,
  type BuiltinSidebarSectionId,
  type CustomSidebarSection,
  type SidebarSectionEntry,
  type SidebarSectionFilter,
  type SidebarWorkFacts,
} from '@/lib/sidebarSections';
import type { SidebarWorkRef } from '../works/sidebarWorks';

export type VisibleSidebarSection =
  | { kind: 'pages' }
  | { kind: 'chats' }
  | { kind: 'pinned'; claims: boolean }
  | { kind: 'work'; claims: boolean }
  | { kind: 'custom'; section: CustomSidebarSection; preview: boolean; focus?: true }
  | { kind: 'projects' };

export const resolveVisibleSidebarSections = ({
  sections,
  hiddenSections,
  draft,
  draftIsNew,
  focus = null,
  show,
  keepWorkInPlace,
  keepPinnedInPlace,
  customSections,
  pages,
  oneHome = false,
}: {
  sections: readonly SidebarSectionEntry[];
  hiddenSections: readonly string[];
  draft: CustomSidebarSection | null;
  draftIsNew: boolean;
  focus?: CustomSidebarSection | null;
  show: Readonly<Record<Exclude<BuiltinSidebarSectionId, 'projects' | 'pages'>, boolean>>;
  keepWorkInPlace: boolean;
  keepPinnedInPlace: boolean;
  customSections: boolean;
  pages: boolean;
  /** Every session shows in one place: a pin section or its project. Sections that only repeat sessions step aside. */
  oneHome?: boolean;
}): VisibleSidebarSection[] => {
  if (customSections && focus) {
    const focused: VisibleSidebarSection = { kind: 'custom', section: focus, preview: false, focus: true };
    if (!oneHome) return [focused];
    // Chats and pins stay above the panel, exactly as they are without a focus.
    const shared = resolveVisibleSidebarSections({ sections, hiddenSections, draft, draftIsNew, show, keepWorkInPlace, keepPinnedInPlace, customSections, pages: false, oneHome })
      .filter((entry) => entry.kind === 'chats' || entry.kind === 'pinned' || (entry.kind === 'custom' && entry.section.grouping === 'time'));
    return [...shared, focused];
  }
  const entries: SidebarSectionEntry[] = [...sections];
  if (customSections && draft && draftIsNew) {
    const pinnedIndex = entries.findIndex((entry) => entry.kind === 'builtin' && entry.id === 'pinned');
    entries.splice(pinnedIndex >= 0 ? pinnedIndex + 1 : 0, 0, draft);
  }
  const hidden = new Set(hiddenSections);
  return entries.flatMap((entry): VisibleSidebarSection[] => {
    if (entry.kind === 'builtin') {
      switch (entry.id) {
        case 'pages': return pages && !hidden.has('pages') ? [{ kind: 'pages' }] : [];
        case 'chats': return show.chats ? [{ kind: 'chats' }] : [];
        case 'pinned': return show.pinned ? [{ kind: 'pinned', claims: oneHome || !keepPinnedInPlace }] : [];
        case 'work': return show.work && !oneHome ? [{ kind: 'work', claims: !keepWorkInPlace }] : [];
        case 'projects': return [{ kind: 'projects' }];
      }
    }
    if (!customSections) return [];
    if (draft && draft.id === entry.id) return [{ kind: 'custom', section: draft, preview: true }];
    if (hidden.has(entry.id)) return [];
    if (!oneHome || entry.grouping === 'project') return [{ kind: 'custom', section: entry, preview: false }];
    return isPinListSection(entry) ? [{ kind: 'custom', section: { ...entry, claims: true }, preview: false }] : [];
  });
};

/** A section of its own pin list, which holds sessions the default Pinned section does not. */
export const isPinListSection = ({ filter }: CustomSidebarSection): boolean => filter.pins.length > 0 && !filter.pins.includes(DEFAULT_PIN_LIST);

type SidebarSectionMembership = {
  pinned: readonly SidebarWorkRef[];
  work: readonly SidebarWorkRef[];
  custom: ReadonlyMap<string, readonly SidebarWorkRef[]>;
  projectGroups: ReadonlyMap<string, readonly string[]>;
  claimedKeys: ReadonlySet<string>;
  claimedProjectIds: ReadonlySet<string>;
};

const takesFromWork = (filter: SidebarSectionFilter): boolean => filter.states.length === 0 && !filter.exclude?.states.length;
const isChatWork = (ref: SidebarWorkRef): boolean => ref.kind === 'session' && ref.chat === true;

export const isChatListedInPinSections = (
  sections: readonly VisibleSidebarSection[],
  pinList: string | null,
  factsOf: () => SidebarWorkFacts,
  now: number,
): boolean => sections.some((section) => {
  if (section.kind === 'pinned') return pinList === DEFAULT_PIN_LIST;
  return section.kind === 'custom' && section.section.grouping === 'time' && section.section.filter.pins.length > 0
    && matchesSidebarSectionFilter(section.section.filter, factsOf(), now);
});

export const resolveSidebarSectionMembership = ({
  sections,
  pinned,
  work,
  isPinned,
  all,
  isEligible = () => true,
  projectIds,
  factsOf,
  now,
}: {
  sections: readonly VisibleSidebarSection[];
  pinned: readonly SidebarWorkRef[];
  work: readonly SidebarWorkRef[];
  isPinned: (ref: SidebarWorkRef) => boolean;
  all: readonly SidebarWorkRef[];
  isEligible?: (ref: SidebarWorkRef, pins: readonly string[]) => boolean;
  projectIds: ReadonlySet<string>;
  factsOf: (ref: SidebarWorkRef) => SidebarWorkFacts;
  now: number;
}): SidebarSectionMembership => {
  const claimedKeys = new Set<string>();
  const takenFromWork = new Set<string>();
  let workClaims = false;
  const claimedProjectIds = new Set<string>();
  const custom = new Map<string, readonly SidebarWorkRef[]>();
  const projectGroups = new Map<string, readonly string[]>();
  let pinnedRefs: readonly SidebarWorkRef[] = [];
  let workRefs: readonly SidebarWorkRef[] = [];
  const claimFromProjects = (refs: readonly SidebarWorkRef[], outOfProjects: boolean): void => {
    if (outOfProjects) for (const ref of refs) claimedKeys.add(ref.key);
  };
  for (const section of sections) {
    switch (section.kind) {
      case 'pages':
      case 'chats':
      case 'projects':
        continue;
      case 'pinned':
        pinnedRefs = [...pinned];
        claimFromProjects(pinnedRefs, section.claims);
        continue;
      case 'work':
        workRefs = work;
        workClaims = section.claims;
        continue;
      case 'custom': {
        const { section: definition } = section;
        if (definition.grouping === 'project') {
          const ids = definition.filter.projectIds.filter((id) => projectIds.has(id) && !claimedProjectIds.has(id));
          projectGroups.set(definition.id, ids);
          ids.forEach((id) => claimedProjectIds.add(id));
          continue;
        }
        const { filter } = definition;
        const refs = hasSidebarSectionConditions(filter)
          ? all.filter((ref) => isEligible(ref, filter.pins) && (filter.pins.length > 0 || section.focus || !isChatWork(ref)) && matchesSidebarSectionFilter(filter, factsOf(ref), now))
          : [];
        custom.set(definition.id, refs);
        if (takesFromWork(filter)) for (const ref of refs) takenFromWork.add(ref.key);
        claimFromProjects(refs, definition.claims);
        continue;
      }
    }
  }
  workRefs = workRefs.filter((ref) => !takenFromWork.has(ref.key));
  claimFromProjects(workRefs.filter((ref) => !isPinned(ref)), workClaims);
  return { pinned: pinnedRefs, work: workRefs, custom, projectGroups, claimedKeys, claimedProjectIds };
};
