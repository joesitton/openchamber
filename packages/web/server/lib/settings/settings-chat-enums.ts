import { z } from 'zod';
import type { SettingsDocument } from './settings-helpers.js';

const chatEnumSettingsSchema = z.object({
  largeTextPasteBehavior: z.string().trim().pipe(z.enum(['ask', 'attach', 'inline', 'inline-double-paste'])).catch(undefined),
  documentAttachBehavior: z.string().trim().pipe(z.enum(['ask', 'save', 'convert'])).catch(undefined),
  imageExportTarget: z.string().trim().pipe(z.enum(['file', 'clipboard', 'both'])).catch(undefined),
  fileEditorProgram: z.string().trim().pipe(z.enum(['builtin', 'neovim'])).catch(undefined),
  fileEditorKeymap: z.string().trim().pipe(z.enum(['default', 'vim'])).catch(undefined),
  buddySize: z.enum(['small', 'medium', 'large']).optional().catch(undefined),
  buddyPosition: z.enum(['automatic', 'composer', 'left']).optional().catch(undefined),
  openEditsWhileWorking: z.union([
    z.enum(['off', 'auto', 'always']),
    z.boolean().transform((on): 'always' | 'off' => (on ? 'always' : 'off')),
  ]).optional().catch(undefined),
  mainBuddyKind: z.enum(['ghost', 'cat', 'sprout', 'bunny', 'mushroom', 'chick', 'frog', 'wisp']).optional().catch(undefined),
  mainBuddyCoat: z.enum(['first', 'second', 'third']).optional().catch(undefined),
  chatScene: z.enum(['off', 'snow', 'rain', 'gravity', 'galaxy', 'aurora', 'constellations', 'fireflies', 'leaves']).optional().catch(undefined),
  chatSceneStrength: z.enum(['softer', 'soft', 'normal']).optional().catch(undefined),
  chatSceneDensity: z.enum(['sparse', 'normal', 'dense']).optional().catch(undefined),
});

export type ChatEnumSettings = Partial<z.infer<typeof chatEnumSettingsSchema>>;

export const sanitizeChatEnumSettings = (candidate: SettingsDocument): ChatEnumSettings => {
  const parsed = chatEnumSettingsSchema.parse(candidate);
  const result: ChatEnumSettings = {};
  if (parsed.largeTextPasteBehavior !== undefined) result.largeTextPasteBehavior = parsed.largeTextPasteBehavior;
  if (parsed.documentAttachBehavior !== undefined) result.documentAttachBehavior = parsed.documentAttachBehavior;
  if (parsed.imageExportTarget !== undefined) result.imageExportTarget = parsed.imageExportTarget;
  if (parsed.fileEditorProgram !== undefined) result.fileEditorProgram = parsed.fileEditorProgram;
  if (parsed.fileEditorKeymap !== undefined) result.fileEditorKeymap = parsed.fileEditorKeymap;
  if (parsed.buddySize !== undefined) result.buddySize = parsed.buddySize;
  if (parsed.buddyPosition !== undefined) result.buddyPosition = parsed.buddyPosition;
  if (parsed.openEditsWhileWorking !== undefined) result.openEditsWhileWorking = parsed.openEditsWhileWorking;
  if (parsed.mainBuddyKind !== undefined) result.mainBuddyKind = parsed.mainBuddyKind;
  if (parsed.mainBuddyCoat !== undefined) result.mainBuddyCoat = parsed.mainBuddyCoat;
  if (parsed.chatScene !== undefined) result.chatScene = parsed.chatScene;
  if (parsed.chatSceneStrength !== undefined) result.chatSceneStrength = parsed.chatSceneStrength;
  if (parsed.chatSceneDensity !== undefined) result.chatSceneDensity = parsed.chatSceneDensity;
  return result;
};
