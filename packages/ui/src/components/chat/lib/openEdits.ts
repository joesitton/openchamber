import type { OpenEditsMode } from '@/stores/useUIStore';

export const areEditsOpen = (mode: OpenEditsMode, wide: boolean): boolean => mode === 'always' || (mode === 'auto' && wide);

export const nextOpenEditsMode = (mode: OpenEditsMode, last: Exclude<OpenEditsMode, 'off'>, wide: boolean): OpenEditsMode => {
    if (areEditsOpen(mode, wide)) return 'off';
    const wanted = mode === 'off' ? last : mode;
    return areEditsOpen(wanted, wide) ? wanted : 'always';
};
