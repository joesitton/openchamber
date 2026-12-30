import {
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import { useThemeSystem } from '@/contexts/useThemeSystem';
import { useScenePicture } from '@/hooks/useScenePicture';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';
import {
    CHAT_SCENES,
    CHAT_SCENE_DENSITIES,
    CHAT_SCENE_STRENGTHS,
    hasDensity,
    type ChatScene,
    type ChatSceneDensity,
    type ChatSceneId,
    type ChatSceneStrength,
} from './sceneIds';

const SCENE_LABEL = {
    off: 'chat.viewPill.mode.off',
    snow: 'chat.scenes.snow',
    rain: 'chat.scenes.rain',
    gravity: 'chat.scenes.gravity',
    galaxy: 'chat.scenes.galaxy',
    aurora: 'chat.scenes.aurora',
    constellations: 'chat.scenes.constellations',
    fireflies: 'chat.scenes.fireflies',
    leaves: 'chat.scenes.leaves',
} as const satisfies Record<ChatScene, string>;

const STRENGTH_LABEL = {
    softer: 'chat.scenes.strength.softer',
    soft: 'chat.scenes.strength.soft',
    normal: 'chat.scenes.normal',
} as const satisfies Record<ChatSceneStrength, string>;

const DENSITY_LABEL = {
    sparse: 'chat.scenes.density.sparse',
    normal: 'chat.scenes.normal',
    dense: 'chat.scenes.density.dense',
} as const satisfies Record<ChatSceneDensity, string>;

const PICTURE_WIDTH = 230;
const PICTURE_HEIGHT = 128;

function ScenePicture({ scene, dark }: { scene: ChatSceneId; dark: boolean }) {
    const canvasRef = useScenePicture(scene, dark);
    return <canvas ref={canvasRef} width={PICTURE_WIDTH} height={PICTURE_HEIGHT} aria-hidden="true" className="size-full" />;
}

function OptionRow<T extends string>({ title, value, options, onPick, disabled }: {
    title: string;
    value: T;
    options: readonly { id: T; label: string }[];
    onPick: (value: T) => void;
    disabled: boolean;
}) {
    return (
        <DropdownMenuRadioGroup value={value} onValueChange={onPick} aria-label={title} className="flex flex-wrap items-center gap-0.5">
            <DropdownMenuLabel className={cn('flex-1', disabled && 'opacity-50')}>{title}</DropdownMenuLabel>
            {options.map(({ id, label }) => (
                <DropdownMenuRadioItem
                    key={id}
                    value={id}
                    disabled={disabled}
                    closeOnClick={false}
                    className={cn('items-center px-2 text-muted-foreground [&>span:first-child]:hidden', id === value && 'bg-interactive-selection text-interactive-selection-foreground')}
                >
                    {label}
                </DropdownMenuRadioItem>
            ))}
        </DropdownMenuRadioGroup>
    );
}

export function SceneMenu() {
    const { t } = useI18n();
    const scene = useUIStore((state) => state.chatScene);
    const strength = useUIStore((state) => state.chatSceneStrength);
    const density = useUIStore((state) => state.chatSceneDensity);
    const dark = useThemeSystem().currentTheme.metadata.variant === 'dark';

    return (
        <DropdownMenuSub>
            <DropdownMenuSubTrigger className="[&_svg]:ms-0">
                <span className="min-w-0 flex-1">{t('chat.scenes.title')}</span>
                <span className="text-muted-foreground">{t(SCENE_LABEL[scene])}</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-80" data-chat-view-pill>
                <DropdownMenuRadioGroup
                    value={scene}
                    onValueChange={(value: ChatScene) => useUIStore.setState({ chatScene: value })}
                    aria-label={t('chat.scenes.title')}
                    className="grid grid-cols-3 gap-1"
                >
                    {CHAT_SCENES.map((id) => (
                        <DropdownMenuRadioItem
                            key={id}
                            value={id}
                            closeOnClick={false}
                            className="group/scene min-w-0 flex-col items-stretch gap-1 p-1 text-center [&>span:first-child]:hidden"
                        >
                            <span className="block h-12.5 overflow-hidden rounded-md bg-background ring-[0.5px] ring-border group-data-[checked]/scene:ring-[1.5px] group-data-[checked]/scene:ring-foreground">
                                {id === 'off' ? null : <ScenePicture scene={id} dark={dark} />}
                            </span>
                            <span className="oc-truncate typography-meta">{t(SCENE_LABEL[id])}</span>
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator className="my-1" />
                <OptionRow
                    title={t('chat.scenes.strength')}
                    value={strength}
                    options={CHAT_SCENE_STRENGTHS.map((id) => ({ id, label: t(STRENGTH_LABEL[id]) }))}
                    onPick={(value) => useUIStore.setState({ chatSceneStrength: value })}
                    disabled={scene === 'off'}
                />
                <OptionRow
                    title={t('chat.scenes.density')}
                    value={density}
                    options={CHAT_SCENE_DENSITIES.map((id) => ({ id, label: t(DENSITY_LABEL[id]) }))}
                    onPick={(value) => useUIStore.setState({ chatSceneDensity: value })}
                    disabled={!hasDensity(scene)}
                />
            </DropdownMenuSubContent>
        </DropdownMenuSub>
    );
}
