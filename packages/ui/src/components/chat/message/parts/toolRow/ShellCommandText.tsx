import React from 'react';
import { SHELL_TOKEN_CLASS, tokenizeShellCommand } from './shellTokens';

export const ShellCommandText = React.memo(function ShellCommandText({ command }: { command: string }) {
    return tokenizeShellCommand(command).map((token, index) => (
        token.kind === 'plain'
            ? token.text
            : <span key={index} className={SHELL_TOKEN_CLASS[token.kind]}>{token.text}</span>
    ));
});
