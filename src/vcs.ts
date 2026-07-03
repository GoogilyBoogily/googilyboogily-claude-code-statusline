import { execFileSync } from 'node:child_process';

export interface VcsInfo {
    symbol: string;
    name: string;
}

// Run a command in `cwd`, returning trimmed stdout or null on any failure.
// stderr is discarded so a "not a repo" error never leaks into the status line.
function run(command: string, args: string[], cwd: string): string | null {
    try {
        const output = execFileSync(command, args, {
            cwd,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
            windowsHide: true
        }).trim();
        return output.length > 0 ? output : null;
    } catch {
        return null;
    }
}

// jj bookmark(s) at the nearest ancestor of the working copy.
// Revset + template reused from ccstatusline (src/widgets/JjBookmarks.ts).
function getJjBookmarks(cwd: string): VcsInfo | null {
    if (run('jj', ['root'], cwd) === null) {
        return null;
    }
    const output = run('jj', [
        'log', '--no-graph',
        '-r', 'heads(::@ & bookmarks())',
        '--template', 'bookmarks'
    ], cwd);
    const bookmarks = (output ?? '').split(/\s+/).filter(Boolean);
    return { symbol: '🔖', name: bookmarks.length > 0 ? bookmarks.join(', ') : '(no bookmark)' };
}

// Current git branch (empty on detached HEAD).
function getGitBranch(cwd: string): VcsInfo | null {
    if (run('git', ['rev-parse', '--git-dir'], cwd) === null) {
        return null;
    }
    const branch = run('git', ['branch', '--show-current'], cwd);
    return { symbol: '', name: branch ?? '(detached)' };
}

// jj takes precedence: a colocated jj+git repo should report the bookmark.
export function getVcsInfo(cwd: string): VcsInfo | null {
    return getJjBookmarks(cwd) ?? getGitBranch(cwd);
}
