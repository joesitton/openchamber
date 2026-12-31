const RENAMED_SETTINGS = new Map<string, string>([
  ['buddySize', 'petSize'],
  ['buddyPosition', 'petPosition'],
  ['buddySet', 'petSet'],
  ['mainBuddyKind', 'mainPetKind'],
  ['mainBuddyCoat', 'mainPetCoat'],
]);

export const isRenamedSettingsKey = (key: string): boolean => RENAMED_SETTINGS.has(key);

export const renameSettingsFields = <Field>(fields: Record<string, Field>) => Object.fromEntries(
  Object.entries(fields).flatMap(([key, field]) => {
    const name = RENAMED_SETTINGS.get(key);
    if (name === undefined) return [[key, field] as const];
    return Object.hasOwn(fields, name) ? [] : [[name, field] as const];
  }),
);
