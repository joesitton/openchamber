import { StatusMark } from '@/components/session/StatusMark';

export const PendingRequestIcon = ({ kind }: { kind: 'permission' | 'form' }) => (
  <StatusMark name={kind === 'permission' ? 'status-permission' : 'status-question'} />
);
