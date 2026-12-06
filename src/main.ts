import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { basename, join, sep } from 'node:path';

import {
    getContextMetrics,
    getRateLimits,
    formatTokens,
    formatWindowSize,
    formatResetIn,
    type StatusJSON
} from './context';
import { renderBar } from './bar';
import { getVcsInfo } from './vcs';
import { fg } from './theme';

const SEPARATOR = `  ${fg('surface2', '│')}  `;
const DIR_MAX_LENGTH = 40;

// Prefer showing the project name plus any nested tail (e.g. "myapp/src/api"),
// falling back to just the current folder. Long paths are middle-truncated.
function formatDir(currentDir?: string, projectDir?: string): string {
    if (!currentDir) {
        return 'unknown';
    }
    let label = basename(currentDir);
    if (projectDir && currentDir !== projectDir && currentDir.startsWith(projectDir + sep)) {
        label = `${basename(projectDir)}/${currentDir.slice(projectDir.length + 1)}`;
    }
    if (label.length > DIR_MAX_LENGTH) {
        label = `…${label.slice(label.length - DIR_MAX_LENGTH + 1)}`;
    }
    return label;
}

function buildStatusLine(data: StatusJSON): string {
    const currentDir = data.workspace?.current_dir;

    const dirSegment = fg('blue', formatDir(currentDir, data.workspace?.project_dir), true);

    const vcs = currentDir ? getVcsInfo(currentDir) : null;
    const vcsSegment = vcs ? `${vcs.symbol} ${fg('mauve', vcs.name)}` : null;

    const metrics = getContextMetrics(data);
    const modelName = data.model?.display_name ?? 'unknown';
    const modelSegment = `${fg('teal', modelName)} ${fg('overlay1', '·')} `
        + fg('subtext0', formatWindowSize(metrics.windowSize));

    const topLine = [dirSegment, vcsSegment, modelSegment]
        .filter((segment): segment is string => segment !== null)
        .join(SEPARATOR);

    const contextTokens = metrics.usedTokens !== null
        ? fg('subtext0', `${formatTokens(metrics.usedTokens)} / ${formatTokens(metrics.windowSize)}`)
        : '';
    const lines = [topLine, barLine('ctx', metrics.usedPercentage, contextTokens)];

    for (const limit of getRateLimits(data)) {
        const resetText = limit.resetsAt !== null
            ? `${fg('overlay1', '↻')} ${fg('subtext0', formatResetIn(limit.resetsAt))}`
            : '';
        lines.push(barLine(limit.label, limit.usedPercentage, resetText));
    }

    return lines.join('\n');
}

// One labeled bar row: "5h   ━━━╸────  62%  ↻ 2h 14m".
function barLine(label: string, percentage: number | null, suffix: string): string {
    const labelText = fg('subtext0', label.padEnd(3));
    const bar = renderBar(percentage ?? 0);
    const pctText = fg('text', percentage !== null ? `${Math.round(percentage)}%` : '--%', true);
    return `${labelText}  ${bar}  ${pctText}${suffix ? `  ${suffix}` : ''}`;
}

// Herdr's sidebar consumes a weekly snapshot. Empty startup payloads and
// redraws of expired sessions must leave the last usable reading in place.
function writeUsageCache(data: StatusJSON): void {
    if (!data.session_id) return;
    const now = Date.now();
    function reading(window: NonNullable<StatusJSON['rate_limits']>['seven_day']) {
        const percentage = window?.used_percentage;
        const resets = window?.resets_at;
        if (typeof percentage !== 'number' || !Number.isFinite(percentage)
            || percentage < 0 || percentage > 100 || typeof resets !== 'number'
            || !Number.isFinite(resets) || resets * 1000 <= now) return;
        return { percentage, resets: resets * 1000 };
    }
    const weekly = reading(data.rate_limits?.seven_day);
    if (!weekly) return;
    const short = reading(data.rate_limits?.five_hour);
    const snapshot = {
        sevenDay: weekly.percentage,
        sevenDayResets: weekly.resets,
        ...(short && { fiveHour: short.percentage, fiveHourResets: short.resets })
    };
    const directory = join(homedir(), '.claude', 'statusline');
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const temporary = join(directory, `.usage-cache-${randomUUID()}.tmp`);
    try {
        writeFileSync(temporary, JSON.stringify(snapshot), { flag: 'wx', mode: 0o600 });
        renameSync(temporary, join(directory, '.usage-cache.json'));
    } finally {
        rmSync(temporary, { force: true });
    }
}

async function main(): Promise<void> {
    let raw = '';
    try {
        raw = await Bun.stdin.text();
        const data = JSON.parse(raw) as StatusJSON;
        process.stdout.write(buildStatusLine(data) + '\n');
        try {
            writeUsageCache(data);
        } catch (error) {
            process.stderr.write(`statusline usage cache error: ${String(error)}\n`);
        }
    } catch (error) {
        // Fail soft: a broken status line must never blank the bar. Emit a
        // minimal line and log the cause to stderr for `claude --debug`.
        process.stderr.write(`statusline error: ${String(error)}\n`);
        process.stdout.write(fg('red', 'statusline unavailable') + '\n');
    }
}

void main();
