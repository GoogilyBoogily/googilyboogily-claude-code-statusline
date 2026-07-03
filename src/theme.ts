// Catppuccin Macchiato palette (https://github.com/catppuccin/catppuccin).
// Every value is a #rrggbb hex string; the renderer turns them into 24-bit
// truecolor ANSI escapes. Names match the official palette exactly.
export const palette = {
    rosewater: '#f4dbd6',
    flamingo: '#f0c6c6',
    pink: '#f5bde6',
    mauve: '#c6a0f6',
    red: '#ed8796',
    maroon: '#ee99a0',
    peach: '#f5a97f',
    yellow: '#eed49f',
    green: '#a6da95',
    teal: '#8bd5ca',
    sky: '#91d7e3',
    sapphire: '#7dc4e4',
    blue: '#8aadf4',
    lavender: '#b7bfe0',
    text: '#cad3f5',
    subtext1: '#b8c0e0',
    subtext0: '#a5adcb',
    overlay2: '#939ab7',
    overlay1: '#8087a2',
    overlay0: '#6e738d',
    surface2: '#5b6078',
    surface1: '#494d64',
    surface0: '#363a4f',
    base: '#24273a',
    mantle: '#1e2030',
    crust: '#181926'
} as const;

export type PaletteColor = keyof typeof palette;

export const RESET = '\x1b[0m';
export const BOLD = '\x1b[1m';

export type Rgb = [number, number, number];

export function rgbFromHex(hex: string): Rgb {
    const value = parseInt(hex.slice(1), 16);
    return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

// Wrap text in an explicit 24-bit foreground color, resetting afterward.
export function fgRgb([red, green, blue]: Rgb, text: string, bold = false): string {
    const boldCode = bold ? BOLD : '';
    return `${boldCode}\x1b[38;2;${red};${green};${blue}m${text}${RESET}`;
}

// Wrap text in a named palette color.
export function fg(color: PaletteColor, text: string, bold = false): string {
    return fgRgb(rgbFromHex(palette[color]), text, bold);
}
