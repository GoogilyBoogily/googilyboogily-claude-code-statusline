// Subset of the JSON Claude Code sends the status line on stdin. Only the
// fields this status line consumes are typed; everything is optional because
// most fields are absent or null early in a session.
// Full schema: https://code.claude.com/docs/en/statusline
export interface StatusJSON {
    session_id?: string;
    model?: { id?: string; display_name?: string };
    workspace?: { current_dir?: string; project_dir?: string };
    context_window?: {
        context_window_size?: number;
        used_percentage?: number | null;
        total_input_tokens?: number;
        current_usage?: {
            input_tokens?: number;
            cache_creation_input_tokens?: number;
            cache_read_input_tokens?: number;
        } | null;
    };
    exceeds_200k_tokens?: boolean;
    rate_limits?: {
        five_hour?: RateLimitWindow;
        seven_day?: RateLimitWindow;
    };
}

interface RateLimitWindow {
    used_percentage?: number;
    resets_at?: number; // unix epoch seconds
}

export interface RateLimit {
    label: string;
    usedPercentage: number;
    resetsAt: number | null;
}

export interface ContextMetrics {
    windowSize: number;
    usedTokens: number | null;
    usedPercentage: number | null;
}

const DEFAULT_WINDOW_SIZE = 200_000;

// Extract context-window usage. Percentage prefers Claude Code's pre-computed
// `used_percentage`; otherwise it is derived from input-only tokens
// (input + cache creation + cache read) to match how the docs define it.
export function getContextMetrics(data: StatusJSON): ContextMetrics {
    const context = data.context_window;
    const windowSize = context?.context_window_size && context.context_window_size > 0
        ? context.context_window_size
        : DEFAULT_WINDOW_SIZE;

    const usage = context?.current_usage;
    const usedTokens = usage
        ? (usage.input_tokens ?? 0)
            + (usage.cache_creation_input_tokens ?? 0)
            + (usage.cache_read_input_tokens ?? 0)
        : (context?.total_input_tokens ?? null);

    let usedPercentage: number | null = null;
    if (typeof context?.used_percentage === 'number') {
        usedPercentage = context.used_percentage;
    } else if (usedTokens !== null) {
        usedPercentage = (usedTokens / windowSize) * 100;
    }
    if (usedPercentage !== null) {
        usedPercentage = Math.max(0, Math.min(100, usedPercentage));
    }

    return { windowSize, usedTokens, usedPercentage };
}

// Compact token count: 76200 -> "76k", 1_000_000 -> "1.0M".
export function formatTokens(count: number): string {
    if (count >= 1_000_000) {
        return `${(count / 1_000_000).toFixed(1)}M`;
    }
    if (count >= 1_000) {
        return `${Math.round(count / 1_000)}k`;
    }
    return `${count}`;
}

// Present rate-limit windows (5-hour, 7-day), in order. Each is absent unless
// the account is Pro/Max and has made at least one API call this session.
export function getRateLimits(data: StatusJSON): RateLimit[] {
    const windows: Array<[string, RateLimitWindow | undefined]> = [
        ['5h', data.rate_limits?.five_hour],
        ['7d', data.rate_limits?.seven_day]
    ];
    const limits: RateLimit[] = [];
    for (const [label, window] of windows) {
        if (window && typeof window.used_percentage === 'number') {
            limits.push({
                label,
                usedPercentage: Math.max(0, Math.min(100, window.used_percentage)),
                resetsAt: typeof window.resets_at === 'number' ? window.resets_at : null
            });
        }
    }
    return limits;
}

// Time until a unix-epoch-seconds timestamp, top two units: "3d 5h", "2h 14m",
// "14m". Returns "now" once elapsed.
export function formatResetIn(resetsAtSeconds: number): string {
    const remaining = Math.floor(resetsAtSeconds - Date.now() / 1000);
    if (remaining <= 0) {
        return 'now';
    }
    const days = Math.floor(remaining / 86_400);
    const hours = Math.floor((remaining % 86_400) / 3_600);
    const minutes = Math.floor((remaining % 3_600) / 60);
    if (days > 0) {
        return `${days}d ${hours}h`;
    }
    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
}

// Human label for the maximum window: 200000 -> "200K", 1000000 -> "1M".
export function formatWindowSize(size: number): string {
    if (size >= 1_000_000) {
        const millions = size / 1_000_000;
        return `${Number.isInteger(millions) ? millions : millions.toFixed(1)}M`;
    }
    return `${Math.round(size / 1_000)}K`;
}
