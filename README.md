# googilyboogily-claude-code-statusline

A prettier status line for [Claude Code](https://code.claude.com/docs/en/statusline),
themed with [Catppuccin Macchiato](https://github.com/catppuccin/catppuccin).
Written in TypeScript, compiled to a single self-contained binary with
[Bun](https://bun.sh) — no runtime to install, it just runs.

```
my-app/src/api │ 🔖 main │ Opus 4.8 · 1M
ctx  ━━━━━━━╸────────────  38%  76k / 1.0M
5h   ━━━━━━━━━━━━╸───────  62%  ↻ 3h 14m
7d   ━━━━━━━━━━━━━━━━━╸──  88%  ↻ 5d 5h
```

## What it does

Claude Code hands your status line a blob of session JSON on stdin. This reads
it and prints three-ish lines of color:

- **Directory** — the project name plus any nested tail (`my-app/src/api`),
  middle-truncated when it gets long.
- **VCS** — your jj bookmark (🔖) when you're in a jujutsu repo, otherwise the
  git branch (). Hidden entirely when you're not in a repo.
- **Model + window** — the model name and its max context window (200K or 1M).
- **Bars** — thin heavy-line progress bars with a per-cell gradient that walks
  the Catppuccin ramp (green → yellow → peach → red) by fill position. So a
  fuller bar lights up more of the ramp and the leading edge climbs toward red.
  - `ctx` — context window usage, with `used / max` tokens.
  - `5h` / `7d` — your Claude.ai rate-limit windows, each with a `↻ resets in`
    countdown. These only show up on Pro/Max after the first API call, and each
    window is independent.

Everything is null-safe. Early in a session, or on Free, the rate-limit rows
just don't render. If the JSON is ever busted it prints a single fallback line
instead of blanking your bar.

## What you can tune

It's a handful of small files. The knobs worth touching:

- **Palette** — `src/theme.ts` has the full Catppuccin Macchiato set.
- **Bar width + glyphs** — consts at the top of `src/bar.ts`.
- **Gradient ramp** — the `GRADIENT` array in `src/bar.ts`. Swap the anchor
  colors for a cooler run (say green → teal → blue → mauve) and rebuild.
- **Layout / segments** — `buildStatusLine()` in `src/main.ts`.

## Install

You need [Bun](https://bun.sh) to build it. Once it's a binary, Bun isn't needed
to run it.

From the project directory, the two commands:

```bash
bun install
bun run build      # → dist/statusline
```

Then point Claude Code at the binary. Add this to `~/.claude/settings.json`,
using the **absolute** path to your `dist/statusline` (a leading `~` works too
since the command runs in a shell):

```json
"statusLine": {
  "type": "command",
  "command": "/absolute/path/to/googilyboogily-claude-code-statusline/dist/statusline",
  "refreshInterval": 30
}
```

`refreshInterval` is optional but I'd keep it — the `↻ resets in` countdowns
only tick on Claude Code events otherwise, so they go stale while you're idle.
30 seconds keeps them honest.

Rebuild with `bun run build` after any source change. The settings path stays
the same, so you only wire it up once.

### Let Claude install it for you

Don't want to do it by hand? Drop this into Claude Code from the project dir:

> Install this Claude Code status line. Run `bun install` then `bun run build`
> in this directory. Then back up my current `statusLine` value from
> `~/.claude/settings.json`, and update `statusLine.command` to the absolute
> path of `dist/statusline`. Add `"refreshInterval": 30` too. Leave the rest of
> my settings alone.

## Test it

```bash
bun run demo       # renders scripts/mock.json
```

Or feed it your own mock JSON:

```bash
echo '{"model":{"display_name":"Opus 4.8"},"workspace":{"current_dir":"'"$PWD"'"},"context_window":{"context_window_size":1000000,"used_percentage":42}}' | ./dist/statusline
```
