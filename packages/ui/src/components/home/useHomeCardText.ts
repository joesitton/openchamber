import { toolDisplayName } from '@/components/chat/message/parts/toolRow/toolDescriptions';
import { useLoadSessionTodos } from '@/components/chat/work-status/useLoadSessionTodos';
import { ACTIVITY_KEY } from '@/components/overview/overviewActivityLabels';
import { useAskedText } from '@/components/overview/useOverviewData';
import type { OverviewAsk } from '@/components/overview/useSessionSignals';
import type { HomeEntry } from '@/lib/home/homeSections';
import { homeTaskOf, type HomeWords } from '@/lib/home/homeTask';
import { useI18n } from '@/lib/i18n';
import { getCurrentSessionAssist } from '@/lib/sessionAssistMetadata';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useSessionTodos } from '@/stores/useSessionTodosStore';
import { currentLiveTool, useSessionLiveWorkStore } from '@/sync/session-live-work';

export type HomeCardFacts = { card: HomeEntry; place: string; ask: OverviewAsk | undefined; words: HomeWords | undefined };

export const asSentence = (text: string, locale: string): string => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

export const useHomeStep = ({ session, look, activity }: HomeEntry): string | null => {
  const { t, locale } = useI18n();
  const tool = useSessionLiveWorkStore((state) => (look === 'running' ? currentLiveTool(state.tools.get(session.id)) : undefined));
  if (look === 'waiting' && activity) return activity === 'subagent' ? t('home.waiting.subagent') : asSentence(t(ACTIVITY_KEY[activity]), locale);
  if (look !== 'running') return null;
  if (!tool) return t('overview.section.running');
  if (tool.title) return tool.title;
  const file = tool.path?.split(/[\\/]/).at(-1);
  return file ? `${toolDisplayName(tool.name, t)} · ${file}` : toolDisplayName(tool.name, t);
};

export const useHomeCardText = ({ card: { session, look }, ask, words }: HomeCardFacts) => {
  const { t, locale } = useI18n();
  const askedText = useAskedText();
  const works = look === 'running' || look === 'waiting';
  useLoadSessionTodos(session.id, resolveGlobalSessionDirectory(session) ?? session.directory, works || look === 'asks');
  const todos = useSessionTodos(session.id);
  const task = works || look === 'asks' ? homeTaskOf(todos, words?.asked ?? '') : null;
  const said = words?.said ?? '';
  const question = look === 'asks'
    ? (ask && askedText(ask)) || getCurrentSessionAssist(session)?.quote || said || asSentence(t('overview.reason.question'), locale)
    : null;
  return { works, task, question, said: said || (look === 'failed' ? asSentence(t('overview.reason.error'), locale) : '') };
};
