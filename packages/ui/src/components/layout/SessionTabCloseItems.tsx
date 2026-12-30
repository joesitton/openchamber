import { SessionMenuItemHint } from '@/components/session/SessionMenuItemHint';
import { Icon } from '@/components/icon/Icon';
import { useI18n } from '@/lib/i18n';
import type { SessionTabMenuArgs } from './SessionTabsStrip';

export function SessionTabCloseItems({ closeTab, closeOtherTabs, components: { Item } }: Pick<SessionTabMenuArgs, 'closeTab' | 'closeOtherTabs' | 'components'>) {
  const { t } = useI18n();
  return (
    <>
      <Item onClick={closeTab} className="[&>svg]:me-1">
        <Icon name="close" className="me-1 h-4 w-4" />{t('header.sessionTabs.closeTab')}
      </Item>
      <SessionMenuItemHint hint={t('sessions.sidebar.session.menuHint.closeOtherTabs')}>
        <Item onClick={closeOtherTabs} className="[&>svg]:me-1">
          <Icon name="close-circle" className="me-1 h-4 w-4" />{t('header.sessionTabs.closeOtherTabs')}
        </Item>
      </SessionMenuItemHint>
    </>
  );
}
