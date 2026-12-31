import { z } from 'zod';
import type { SettingsDocument } from './settings-helpers.js';

const chatEnumSettingsSchema = z.object({
  largeTextPasteBehavior: z.string().trim().pipe(z.enum(['ask', 'attach', 'inline', 'inline-double-paste'])).catch(undefined),
  documentAttachBehavior: z.string().trim().pipe(z.enum(['ask', 'save', 'convert'])).catch(undefined),
  imageExportTarget: z.string().trim().pipe(z.enum(['file', 'clipboard', 'both'])).catch(undefined),
  fileEditorProgram: z.string().trim().pipe(z.enum(['builtin', 'neovim'])).catch(undefined),
  fileEditorKeymap: z.string().trim().pipe(z.enum(['default', 'vim'])).catch(undefined),
  petsEnabled: z.boolean().optional().catch(undefined),
  petSize: z.enum(['small', 'medium', 'large']).optional().catch(undefined),
  petPosition: z.enum(['automatic', 'composer', 'left']).optional().catch(undefined),
  openEditsWhileWorking: z.union([
    z.enum(['off', 'auto', 'always']),
    z.boolean().transform((on): 'always' | 'off' => (on ? 'always' : 'off')),
  ]).optional().catch(undefined),
  petSet: z.enum(['animals', 'plants', 'elementals', 'mixed']).optional().catch(undefined),
  mainPetKind: z.enum([
    'cat', 'bunny', 'chick', 'frog', 'penguin', 'axolotl', 'hammerhead', 'alligator', 'dog',
    'sprout', 'mushroom', 'cactus', 'monstera', 'snakePlant', 'succulent', 'bonsai',
    'wisp', 'ghost', 'droplet', 'cloud',
  ]).optional().catch(undefined),
  mainPetCoat: z.enum(['first', 'second', 'third']).optional().catch(undefined),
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
  if (parsed.petsEnabled !== undefined) result.petsEnabled = parsed.petsEnabled;
  if (parsed.petSize !== undefined) result.petSize = parsed.petSize;
  if (parsed.petPosition !== undefined) result.petPosition = parsed.petPosition;
  if (parsed.openEditsWhileWorking !== undefined) result.openEditsWhileWorking = parsed.openEditsWhileWorking;
  if (parsed.petSet !== undefined) result.petSet = parsed.petSet;
  if (parsed.mainPetKind !== undefined) result.mainPetKind = parsed.mainPetKind;
  if (parsed.mainPetCoat !== undefined) result.mainPetCoat = parsed.mainPetCoat;
  if (parsed.chatScene !== undefined) result.chatScene = parsed.chatScene;
  if (parsed.chatSceneStrength !== undefined) result.chatSceneStrength = parsed.chatSceneStrength;
  if (parsed.chatSceneDensity !== undefined) result.chatSceneDensity = parsed.chatSceneDensity;
  return result;
};
