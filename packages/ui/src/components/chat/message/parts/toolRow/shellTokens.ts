type ShellTokenKind = 'plain' | 'command' | 'subcommand' | 'keyword' | 'string' | 'flag' | 'variable' | 'path' | 'glob' | 'comment';

export interface ShellToken {
    kind: ShellTokenKind;
    text: string;
}

export const SHELL_TOKEN_CLASS = {
    command: 'oc-sh-cmd',
    subcommand: 'oc-sh-sub',
    keyword: 'oc-sh-kw',
    string: 'oc-sh-str',
    flag: 'oc-sh-flag',
    variable: 'oc-sh-var',
    path: 'oc-sh-path',
    glob: 'oc-sh-glob',
    comment: 'oc-sh-comment',
} as const satisfies Record<Exclude<ShellTokenKind, 'plain'>, string>;

const SHELL_KEYWORDS = new Set([
    'if', 'then', 'else', 'elif', 'fi',
    'for', 'do', 'done',
    'while', 'until', 'case', 'esac',
    'export', 'local', 'unset', 'return', 'exit', 'function',
    '{', '}', '!',
]);

export const COMMAND_PREFIX_KEYWORDS = new Set(['if', 'elif', 'then', 'do', 'else', 'while', 'until', '{', '!']);
export const COMMAND_WRAPPERS = new Set(['sudo', 'env', 'time', 'exec', 'nohup', 'nice', 'command', 'builtin']);

const SUBCOMMAND_TOOLS = new Set([
    'git', 'gh', 'bun', 'npm', 'pnpm', 'yarn', 'deno', 'cargo', 'go', 'uv', 'pip', 'brew',
    'docker', 'podman', 'kubectl', 'helm', 'terraform', 'gcloud', 'aws', 'systemctl', 'launchctl',
]);
const VALUE_FLAGS = new Set(['-C', '-c', '-n', '-R', '--cwd', '--context', '--filter', '--namespace', '--prefix', '--profile', '--project', '--region', '--repo']);

const SPACE = /(?:[^\S\n]|\\\r?\n)+/y;
const COMMENT = /#[^\n]*/y;
const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\1/y;
const REDIRECT = /\d+>&\d+|>&\d+|&>>|&>|\d*>>|\d*>|<<<|<<|<>|</y;
const SEPARATOR = /&&|\|\||\|&|;;|\(\)|[&|;]/y;
const ARITHMETIC = /\$?\(\([^()]*(?:\([^()]*\)[^()]*)*\)\)/y;
const OPEN = /\$?\(/y;
const SINGLE_QUOTED = /'[^']*'?/y;
const DOUBLE_QUOTED_TEXT = /(?:\\[\s\S]|[^"\\$])+|\\/y;
const VARIABLE = /\$(?:\{[^}]*\}?|[A-Za-z_]\w*|[0-9?*@#$!-])?/y;
const WORD = /(?:\\[^\r\n]|[^\s;&|<>()"'$\\])+|\\/y;

const GLOB_PART = /[*?]+|(?:\\[\s\S]|[^*?\\])+|\\/g;
const ASSIGNMENT = /^([A-Za-z_]\w*=)([\s\S]*)$/;
const DOTTED_PATH = /^(?:~|\.\.?|\.\w[\w.-]*|[\w*?.-]*[\w*?-]\.[A-Za-z]\w{0,5})$/;

const looksLikePath = (word: string): boolean => (
    !word.includes('://') && (word.includes('/') || DOTTED_PATH.test(word))
);

class TokenList {
    readonly tokens: ShellToken[] = [];

    push(kind: ShellTokenKind, text: string): void {
        if (!text) return;
        const last = this.tokens[this.tokens.length - 1];
        if (last?.kind === kind) last.text += text;
        else this.tokens.push({ kind, text });
    }

    pushOperand(word: string): void {
        const assignment = ASSIGNMENT.exec(word);
        if (assignment) {
            this.push('plain', assignment[1]);
            word = assignment[2];
        }
        if (word.includes('://')) {
            this.push('plain', word);
            return;
        }
        const kind = looksLikePath(word) ? 'path' : 'plain';
        for (const part of word.match(GLOB_PART) ?? []) {
            this.push(/^[*?]/.test(part) ? 'glob' : kind, part);
        }
    }
}

interface CommandState {
    position: 'command' | 'subcommand' | 'operand';
    expectIn: boolean;
    previousFlag: string;
    wrapped: boolean;
    assigning: boolean;
    wordStart: boolean;
    inString: boolean;
}

const newCommand = (): CommandState => ({
    position: 'command', expectIn: false, previousFlag: '', wrapped: false, assigning: false, wordStart: true, inString: false,
});

export function tokenizeShellCommand(command: string): ShellToken[] {
    const list = new TokenList();
    const heredocs: string[] = [];
    const outer: CommandState[] = [];
    let index = 0;
    let state = newCommand();

    const take = (pattern: RegExp): RegExpExecArray | null => {
        pattern.lastIndex = index;
        const match = pattern.exec(command);
        if (match) index = pattern.lastIndex;
        return match;
    };
    const takeHeredocBodies = () => {
        for (const delimiter of heredocs.splice(0)) {
            const end = new RegExp(`^\\t*${delimiter}$`, 'gm');
            end.lastIndex = index;
            const stop = end.exec(command) ? end.lastIndex : command.length;
            list.push('plain', command.slice(index, stop));
            index = stop;
        }
    };
    const isWrapperValue = () => state.wrapped && state.previousFlag === '-u';
    const beginValue = () => {
        if (state.position === 'command' && !state.assigning && !isWrapperValue()) state.position = 'operand';
        state.previousFlag = '';
        state.wordStart = false;
    };
    const openNested = () => {
        beginValue();
        outer.push(state);
        state = newCommand();
    };
    const takeCommandWord = (word: string) => {
        const isValue = isWrapperValue();
        state.previousFlag = '';
        if (ASSIGNMENT.test(word)) {
            list.pushOperand(word);
            state.assigning = true;
        } else if (state.assigning || isValue) {
            list.pushOperand(word);
        } else if (word.startsWith('-')) {
            list.push('flag', word);
            if (state.wrapped) state.previousFlag = word;
            else state.position = 'operand';
        } else if (SHELL_KEYWORDS.has(word)) {
            list.push('keyword', word);
            state.position = COMMAND_PREFIX_KEYWORDS.has(word) ? 'command' : 'operand';
            state.expectIn = word === 'for' || word === 'case';
        } else {
            list.push('command', word);
            state.wrapped = COMMAND_WRAPPERS.has(word);
            if (state.wrapped) return;
            state.position = SUBCOMMAND_TOOLS.has(word.slice(word.lastIndexOf('/') + 1)) ? 'subcommand' : 'operand';
        }
    };
    const takeArgument = (word: string) => {
        const { previousFlag, wordStart } = state;
        state.previousFlag = '';
        if (state.expectIn && word === 'in') {
            list.push('keyword', word);
            state.expectIn = false;
        } else if (wordStart && word.startsWith('-') && word.length > 1) {
            list.push('flag', word);
            state.previousFlag = word;
        } else if (state.position === 'subcommand' && wordStart && !VALUE_FLAGS.has(previousFlag) && /^[a-z][\w:-]*$/.test(word)) {
            list.push('subcommand', word);
            state.position = 'operand';
        } else {
            list.pushOperand(word);
            const isScript = wordStart && !previousFlag && looksLikePath(word);
            if (isScript) state.position = 'operand';
        }
    };
    const takeStringPart = () => {
        let match: RegExpExecArray | null;
        if (command[index] === '"') {
            index += 1;
            list.push('string', '"');
            state.inString = false;
        } else if ((match = take(DOUBLE_QUOTED_TEXT))) {
            list.push('string', match[0]);
        } else if ((match = take(ARITHMETIC))) {
            list.push('plain', match[0]);
        } else if ((match = take(OPEN))) {
            list.push('plain', match[0]);
            openNested();
        } else if ((match = take(VARIABLE))) {
            list.push(match[0] === '$' ? 'string' : 'variable', match[0]);
        }
    };

    while (index < command.length) {
        let match: RegExpExecArray | null;
        if (state.inString) {
            takeStringPart();
        } else if (command[index] === '\n') {
            index += 1;
            list.push('plain', '\n');
            takeHeredocBodies();
            state = newCommand();
        } else if ((match = take(SPACE))) {
            list.push('plain', match[0]);
            state.assigning = false;
            state.wordStart = true;
        } else if (state.wordStart && (match = take(COMMENT))) {
            list.push('comment', match[0]);
        } else if ((match = take(HEREDOC))) {
            list.push('plain', match[0]);
            heredocs.push(match[2]);
        } else if ((match = take(REDIRECT))) {
            list.push('plain', match[0]);
            state.wordStart = true;
        } else if ((match = take(SEPARATOR))) {
            list.push('plain', match[0]);
            state = newCommand();
        } else if ((match = take(ARITHMETIC))) {
            list.push('plain', match[0]);
            beginValue();
        } else if ((match = take(OPEN))) {
            list.push('plain', match[0]);
            openNested();
        } else if (command[index] === ')') {
            index += 1;
            list.push('plain', ')');
            state = outer.pop() ?? newCommand();
        } else if (command[index] === '"') {
            index += 1;
            list.push('string', '"');
            beginValue();
            state.inString = true;
        } else if ((match = take(SINGLE_QUOTED))) {
            list.push('string', match[0]);
            beginValue();
        } else if ((match = take(VARIABLE))) {
            list.push(match[0] === '$' ? 'plain' : 'variable', match[0]);
            beginValue();
        } else if ((match = take(WORD))) {
            if (state.position === 'command') takeCommandWord(match[0]);
            else takeArgument(match[0]);
            state.wordStart = false;
        }
    }

    return list.tokens;
}
