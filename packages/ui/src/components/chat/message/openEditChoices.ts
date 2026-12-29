const CHOICES_MAX = 4000;

type Choice = 'closed' | 'whole';

const choices = new Map<string, Choice>();

const keyOf = (messageId: string, toolId: string): string => `${messageId}\u0000${toolId}`;

export const readOpenEditChoice = (messageId: string, toolId: string): Choice | undefined => choices.get(keyOf(messageId, toolId));

export const writeOpenEditChoice = (messageId: string, toolId: string, choice: Choice | undefined): void => {
    const key = keyOf(messageId, toolId);
    choices.delete(key);
    if (choice === undefined) return;
    choices.set(key, choice);
    if (choices.size <= CHOICES_MAX) return;
    const oldest = choices.keys().next().value;
    if (oldest !== undefined) choices.delete(oldest);
};
