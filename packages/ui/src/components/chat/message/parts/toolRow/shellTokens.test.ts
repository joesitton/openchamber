import { describe, expect, test } from 'bun:test';
import { tokenizeShellCommand } from './shellTokens';

const colored = (command: string) => tokenizeShellCommand(command)
    .filter((token) => token.kind !== 'plain')
    .map((token) => `${token.kind}:${token.text}`);

describe('tokenizeShellCommand', () => {
    test('colors commands, subcommands, flags, strings, paths and comments', () => {
        expect(colored('rg -n "\\.strict\\(\\)" libs/model.ts')).toEqual([
            'command:rg', 'flag:-n', 'string:"\\.strict\\(\\)"', 'path:libs/model.ts',
        ]);
        expect(colored('NODE_ENV=test bun test && git status 2>&1 # check')).toEqual([
            'command:bun', 'subcommand:test', 'command:git', 'subcommand:status', 'comment:# check',
        ]);
    });

    test('colors loops, wildcards and variables, inside double quotes too', () => {
        expect(colored('for f in src/*.ts; do echo "$f" $f \'$f\'; done')).toEqual([
            'keyword:for', 'keyword:in', 'path:src/', 'glob:*', 'path:.ts', 'keyword:do',
            'command:echo', 'string:"', 'variable:$f', 'string:"', 'variable:$f', 'string:\'$f\'', 'keyword:done',
        ]);
    });

    test('reads keywords only where the shell does, and a command after them', () => {
        expect(colored('echo exit')).toEqual(['command:echo']);
        expect(colored('if test -f a; then echo ok; fi')).toEqual([
            'keyword:if', 'command:test', 'flag:-f', 'keyword:then', 'command:echo', 'keyword:fi',
        ]);
    });

    test('finds the subcommand after flags that take a value', () => {
        expect(colored('git -C packages/ui log')).toEqual(['command:git', 'flag:-C', 'path:packages/ui', 'subcommand:log']);
        expect(colored('kubectl -n web get pods')).toEqual(['command:kubectl', 'flag:-n', 'subcommand:get']);
        expect(colored('git -C "$DIR" status')).toEqual([
            'command:git', 'flag:-C', 'string:"', 'variable:$DIR', 'string:"', 'subcommand:status',
        ]);
    });

    test('still finds the command after a quoted assignment, a wrapper or a substitution', () => {
        expect(colored('FOO="a b" sudo -E ls $(git status)')).toEqual([
            'string:"a b"', 'command:sudo', 'flag:-E', 'command:ls', 'command:git', 'subcommand:status',
        ]);
    });

    test('leaves URLs, versions and revision ranges plain', () => {
        expect(colored('curl https://example.com/a.json 1.5.2 HEAD..main')).toEqual(['command:curl']);
    });

    test('starts a command on each line but not after a line continuation', () => {
        expect(colored('# note\nexport A=/dev/null\nbun run \\\n  build && \\\n  git push')).toEqual([
            'comment:# note', 'keyword:export', 'path:/dev/null', 'command:bun', 'subcommand:run', 'command:git', 'subcommand:push',
        ]);
    });

    test('leaves the body of a heredoc plain and colors what follows it', () => {
        expect(colored("python3 - <<'PY' > out.txt\nfor x in y: print(\"it's\")\nPY\necho done")).toEqual([
            'command:python3', 'path:out.txt', 'command:echo',
        ]);
    });

    test('returns to the outer command after a substitution, inside a string too', () => {
        expect(colored('git commit -m "$(cat <<\'EOF\'\nfix: 6" gap (all); then close\nEOF\n)" && git push origin main')).toEqual([
            'command:git', 'subcommand:commit', 'flag:-m', 'string:"', 'command:cat', 'string:"', 'command:git', 'subcommand:push',
        ]);
        expect(colored('echo "a $(git log "$x") b" c')).toEqual([
            'command:echo', 'string:"a ', 'command:git', 'subcommand:log', 'string:"', 'variable:$x', 'string:"', 'string: b"',
        ]);
        expect(colored('git -C $(pwd) status')).toEqual(['command:git', 'flag:-C', 'command:pwd', 'subcommand:status']);
        expect(colored('FOO=$(git status) bun test')).toEqual(['command:git', 'subcommand:status', 'command:bun', 'subcommand:test']);
    });

    test('starts a command after a case arm and in a function body', () => {
        expect(colored('a) git status;;')).toContain('subcommand:status');
        expect(colored('foo() { git status; }')).toEqual(['command:foo', 'keyword:{', 'command:git', 'subcommand:status', 'keyword:}']);
    });

    test('does not take script arguments or flag values for subcommands', () => {
        expect(colored('bun scripts/build.ts web')).toEqual(['command:bun', 'path:scripts/build.ts']);
        expect(colored('aws --profile prod --region us-east-1 s3 ls')).toEqual([
            'command:aws', 'flag:--profile', 'flag:--region', 'subcommand:s3',
        ]);
        expect(colored('kubectl --kubeconfig ~/.kube/x -n web logs')).toContain('subcommand:logs');
        expect(colored('git -C "$DIR"/ui status')).toContain('subcommand:status');
        expect(colored('sudo -u root ls /tmp')).toEqual(['command:sudo', 'flag:-u', 'command:ls', 'path:/tmp']);
        expect(colored('sudo -u "$USER" ls')).toContain('command:ls');
    });

    test('leaves arithmetic plain and reads tests after && as operands', () => {
        expect(colored('echo $((n + 1)) "$((n * (2 + 3)))"')).toEqual(['command:echo', 'string:"', 'string:"']);
        expect(colored('((n++))\necho $((1 << N))\nls src/a.ts')).toEqual(['command:echo', 'command:ls', 'path:src/a.ts']);
        expect(colored('[[ $n -gt 5 && -f stop.txt ]]')).toEqual(['command:[[', 'variable:$n', 'flag:-gt', 'flag:-f', 'path:stop.txt']);
    });

    test('keeps every character, of broken commands too', () => {
        for (const command of [
            '', '$', '\\', '"open', "it's open", '$(', '${X', 'a\u00a0b\r\n\\\r\nc', '<<EOF\nnever closed', 'a "x"\'y\'$z\\ w',
            'cat <<A <<-B\n1\nA\n2\n\tB\nls | tee {a,b}/*.md; }',
            '"a $(b "c $((1 + (2))) ${d', '"$((1 + "', '$((1 << (2', ') "$(x))" ) (', '"\\', '"$"', '$()',
        ]) {
            expect(tokenizeShellCommand(command).map((token) => token.text).join('')).toBe(command);
        }
    });

    test('stays quick on very long commands, broken ones too', () => {
        for (const command of [
            'echo "a b" $x src/a.ts 2>&1 && '.repeat(20_000),
            `"${'${'.repeat(200_000)}`,
            '$(('.repeat(200_000),
            '"$('.repeat(200_000),
        ]) {
            const start = performance.now();
            tokenizeShellCommand(command);
            expect(performance.now() - start).toBeLessThan(1_000);
        }
    });
});
