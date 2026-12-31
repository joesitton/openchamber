import React from 'react';
import { FormCard } from '@/components/chat/FormCard';
import { PetRequest } from '@/components/chat/pets/PetRequest';
import { ScrollableOverlay } from '@/components/ui/ScrollableOverlay';
import type { FormRequest, PermissionRequest } from '@/lib/opencode/model';

export const SessionCardRequest: React.FC<{
  directory: string;
  permission: PermissionRequest | undefined;
  form: FormRequest | undefined;
}> = ({ directory, permission, form }) => {
  if (permission) return <div className="session-card-question" data-peek-request="permission"><PetRequest key={permission.id} permission={permission} directory={directory} /></div>;
  if (!form) return null;
  return (
    <div className="session-card-question" data-peek-request="form">
      <ScrollableOverlay outerClassName="max-h-80" className="pt-1" disableHorizontal>
        <FormCard key={form.id} form={form} keepDraft directory={directory} />
      </ScrollableOverlay>
    </div>
  );
};
