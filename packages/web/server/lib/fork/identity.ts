export const FORK = {
  owner: 'joesitton',
  repository: 'joesitton/openchamber',
  upstreamRepository: 'openchamber/openchamber',
  syncWorkflow: 'fork-sync.yml',
} as const;

export const OFFICIAL_INSTALLS_BLOCKED: boolean = true;

export const OFFICIAL_INSTALL_ERROR = `This is a build of ${FORK.repository}. It does not install official OpenChamber releases.`;

export const refuseOfficialUpdate = async (): Promise<void> => {
  throw new Error(OFFICIAL_INSTALL_ERROR);
};
