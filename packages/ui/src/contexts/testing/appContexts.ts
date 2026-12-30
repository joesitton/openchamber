import type { ThemeContextValue } from '@/contexts/theme-system-context';
import type { GitAPI, RuntimeAPIs } from '@/lib/api/types';
import { getDefaultTheme } from '@/lib/theme/themes';

const unavailable = (): never => { throw new Error('Unexpected runtime API call'); };

const gitOutsideRepository: GitAPI = {
    checkIsGitRepository: async () => false,
    getGitStatus: unavailable, revertGitFile: unavailable, stageGitFile: unavailable, unstageGitFile: unavailable,
    isLinkedWorktree: unavailable, listGitWorktrees: unavailable, getRemotes: unavailable, removeRemote: unavailable,
    getGitBranches: unavailable, getGitUnpushedBranchCounts: unavailable, createBranch: unavailable, renameBranch: unavailable, deleteGitBranch: unavailable,
    planNetworkOperation: unavailable, executeNetworkOperation: unavailable, getNetworkOperation: unavailable, cancelNetworkOperation: unavailable,
    issueContributorDestination: unavailable, listContributorDestinations: unavailable, inspectCheckoutTrust: unavailable, decideCheckoutTrust: unavailable,
    listGitStashes: unavailable, countGitStashFiles: unavailable, stashGitChanges: unavailable, applyGitStash: unavailable, popGitStash: unavailable, dropGitStash: unavailable,
    getGitIdentities: unavailable, createGitIdentity: unavailable, updateGitIdentity: unavailable, deleteGitIdentity: unavailable,
};

export const createTestRuntimeAPIs = ({
    runtime = { platform: 'web', isDesktop: false, isVSCode: false },
    terminal = { createSession: unavailable, connect: unavailable, sendInput: unavailable, resize: unavailable, close: unavailable },
}: Partial<Pick<RuntimeAPIs, 'runtime' | 'terminal'>> = {}): RuntimeAPIs => ({
    runtime,
    terminal,
    git: gitOutsideRepository,
    files: { listDirectory: unavailable, search: unavailable, createDirectory: unavailable },
    get settings() { return unavailable(); },
    get notifications() { return unavailable(); },
    get sourceControl() { return unavailable(); },
});

const theme = getDefaultTheme(false);
export const testThemeContext: ThemeContextValue = {
    currentTheme: theme, availableThemes: [theme], customThemeIds: [], customThemesLoading: false,
    setTheme: unavailable, reloadCustomThemes: unavailable, importTheme: unavailable,
    deleteImportedTheme: unavailable,
    themeMode: 'light', setThemeMode: unavailable, lightThemeId: theme.metadata.id, darkThemeId: getDefaultTheme(true).metadata.id,
    setLightThemePreference: unavailable, setDarkThemePreference: unavailable,
};
