import { describe, expect, test } from 'bun:test';
import { formatShellCommandPreview } from './shellCommandPreview';

describe('formatShellCommandPreview', () => {
    const worktree = '/Users/fabio/.local/share/opencode/worktree/eafc9b112c/entry-point-page-type';

    test('strips leading cd to the session directory', () => {
        expect(
            formatShellCommandPreview(`cd ${worktree} && rg -n "\\.strict\\(\\)" libs/athena/src/model.ts`, worktree),
        ).toBe('rg -n "\\.strict\\(\\)" libs/athena/src/model.ts');

        expect(
            formatShellCommandPreview(`cd "${worktree}" ; git status`, worktree),
        ).toBe('git status');

        expect(
            formatShellCommandPreview(`cd '${worktree}/' && bun test`, worktree),
        ).toBe('bun test');
    });

    test('handles leading blank lines and multiline cd chains', () => {
        expect(formatShellCommandPreview('\n\necho ok', worktree)).toBe('echo ok');
        expect(formatShellCommandPreview(`cd ${worktree} &&\nbun test`, worktree)).toBe('bun test');
    });

    test('keeps leading cd to a subdirectory and does not rewrite paths after cd changes directory', () => {
        expect(
            formatShellCommandPreview(`cd ${worktree}/libs/athena-backend-common && bun test`, worktree),
        ).toBe('cd libs/athena-backend-common && bun test');

        expect(
            formatShellCommandPreview(`cd vendor && cat ${worktree}/README.md`, worktree),
        ).toBe(`cd vendor && cat ${worktree}/README.md`);
    });

    test('respects explicit workdir instead of assuming session directory', () => {
        expect(
            formatShellCommandPreview(`cat ${worktree}/README.md`, worktree, `${worktree}/vendor`),
        ).toBe(`cat ${worktree}/README.md`);

        expect(
            formatShellCommandPreview(`cd ${worktree}/vendor && bun test`, worktree, `${worktree}/vendor`),
        ).toBe('bun test');
    });

    test('shortens whole path operands without rewriting literal prose or sibling directories', () => {
        expect(
            formatShellCommandPreview(`rg -n foo ${worktree}/libs/a.ts "${worktree}/libs/b.ts"`, worktree),
        ).toBe('rg -n foo libs/a.ts "libs/b.ts"');

        expect(
            formatShellCommandPreview(`rg -n foo ${worktree}-other/libs/a.ts`, worktree),
        ).toBe(`rg -n foo ${worktree}-other/libs/a.ts`);

        expect(formatShellCommandPreview(`ls ${worktree}`, worktree)).toBe('ls .');
        expect(formatShellCommandPreview(`ls ${worktree}/`, worktree)).toBe('ls .');

        expect(
            formatShellCommandPreview(`echo "Opened: ${worktree}/README.md"`, worktree),
        ).toBe(`echo "Opened: ${worktree}/README.md"`);
    });

    test('uses only the first line and leaves commands untouched without a directory', () => {
        expect(formatShellCommandPreview(`cd ${worktree} && rg foo\necho bar`, worktree)).toBe('rg foo');
        expect(formatShellCommandPreview('echo hello', '')).toBe('echo hello');
    });
});
