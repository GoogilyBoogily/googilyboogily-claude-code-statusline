import { fg, fgRgb, rgbFromHex, palette, type Rgb } from './theme';

// Thin heavy-line progress bar with a per-cell Catppuccin Macchiato gradient.
// Each cell is colored by its POSITION along the bar (green → yellow → peach →
// red), so a fuller bar lights up more of the ramp and the leading edge climbs
// toward red as usage rises. Tune these consts to restyle the bar.
const BAR_WIDTH = 20;          // ponytail: cells; widen/narrow to taste
const FILLED_GLYPH = '━';
const CAP_GLYPH = '╸';
const EMPTY_GLYPH = '─';

// Gradient anchors, evenly spaced across the bar. Swap for any palette ramp.
const GRADIENT: Rgb[] = [palette.green, palette.yellow, palette.peach, palette.red]
    .map(rgbFromHex);

// Color at position t (0..1) along the gradient, linearly interpolated between
// the two nearest anchors.
function gradientAt(t: number): Rgb {
    const clamped = Math.max(0, Math.min(1, t));
    const scaled = clamped * (GRADIENT.length - 1);
    const lowerIndex = Math.min(Math.floor(scaled), GRADIENT.length - 2);
    const fraction = scaled - lowerIndex;
    const lower = GRADIENT[lowerIndex]!;
    const upper = GRADIENT[lowerIndex + 1]!;
    return [
        Math.round(lower[0] + (upper[0] - lower[0]) * fraction),
        Math.round(lower[1] + (upper[1] - lower[1]) * fraction),
        Math.round(lower[2] + (upper[2] - lower[2]) * fraction)
    ];
}

export function renderBar(percentage: number): string {
    const clamped = Math.max(0, Math.min(100, percentage));
    const exactCells = (clamped / 100) * BAR_WIDTH;
    const fullCells = Math.floor(exactCells);
    const hasCap = exactCells - fullCells >= 0.5 && fullCells < BAR_WIDTH;
    const filledLength = fullCells + (hasCap ? 1 : 0);

    let bar = '';
    for (let cell = 0; cell < filledLength; cell++) {
        const glyph = hasCap && cell === filledLength - 1 ? CAP_GLYPH : FILLED_GLYPH;
        bar += fgRgb(gradientAt(cell / (BAR_WIDTH - 1)), glyph);
    }
    bar += fg('surface2', EMPTY_GLYPH.repeat(BAR_WIDTH - filledLength));
    return bar;
}
