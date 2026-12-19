// WCAG contrast of text on the glass materials (ADR-015, ADR-016).
//
//   node scripts/glass-contrast.mjs
//
// The backdrop is pure white or pure black, passed through Glassy UI's
// backdrop-filter (brightness, then contrast; blur and saturate keep a flat
// colour's luminance), then our tint, then Glassy's top sheen (white at
// `sheen`). Glassy's backdrop contrast is 0.9 to 1.02 depending on theme and
// quality; both ends are tried and the worse result is kept. The values below
// mirror src/app/globals.css and Glassy's liquid.css: update both together.
//
// Two kinds of material:
// - held: sheets, toasts, the prominent button and every increased-contrast
//   variant. These must keep 4.5:1; the script fails if one drops below.
// - clear: the tab bar, map controls, switch tracks and photo labels. Clear
//   glass on purpose (ADR-016: the product owner chose Glassy's demo look), so
//   text on them follows whatever is behind; their numbers are reported, not
//   enforced. `prefers-contrast: more` turns them into held glass.

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const clamp = (v) => Math.min(1, Math.max(0, v));

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

function composite({ backdrop, brightness, contrast, tint, alpha, sheen }) {
  const filtered = backdrop.map((c) => clamp((clamp(c * brightness) - 0.5) * contrast + 0.5));
  const tinted = filtered.map((c, i) => tint[i] * alpha + c * (1 - alpha));
  return tinted.map((c) => c + (1 - c) * sheen);
}

// CSS filter functions, in sRGB as browsers apply them, for the prominent
// button's tint (--glass-prominent-tint).
const matrix = (m, c) => [0, 1, 2].map((i) => clamp(m[i][0] * c[0] + m[i][1] * c[1] + m[i][2] * c[2]));
const filters = {
  grayscale: () => (c) => {
    const g = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return [g, g, g];
  },
  contrast: (k) => (c) => c.map((v) => clamp((v - 0.5) * k + 0.5)),
  brightness: (k) => (c) => c.map((v) => clamp(v * k)),
  sepia: () => (c) =>
    matrix([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]], c),
  saturate: (s) => (c) =>
    matrix(
      [
        [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
      ],
      c,
    ),
};
const chain = (steps) => (c) => steps.reduce((v, [name, k]) => filters[name](k)(v), c);

const dark = {
  texts: { foreground: hex("#f3eee4"), muted: hex("#8e99ae"), primary: hex("#d9b36c") },
};
const light = {
  texts: { foreground: hex("#0b1220"), muted: hex("#566072"), primary: hex("#7d5f27") },
};
const white = hex("#ffffff");
const night = hex("#060a13"); // --background (dark), --brand-night
const surfaceDark = hex("#0d1422"); // --surface (dark)
const slate = [100 / 255, 108 / 255, 140 / 255];
const ivory = { ivory: hex("#f3eee4") };

const glass = [
  // Held: sheets and dialogs (Glassy's slab), toasts (its overlay surface).
  ["held", "glass-sheet, dark", { ...dark, tint: night, alpha: 0.3, brightness: 0.16, sheen: 0.05 }],
  ["held", "glass-sheet, light", { ...light, tint: white, alpha: 0.87, brightness: 1, sheen: 0.08 }],
  ["held", "glass-overlay, dark", { ...dark, tint: surfaceDark, alpha: 0.78, brightness: 0.4, sheen: 0.05 }],
  ["held", "glass-overlay, light", { ...light, tint: white, alpha: 0.87, brightness: 1.06, sheen: 0.08 }],
  // Held: increased contrast, where every material turns nearly solid.
  ["held", "any glass, dark, more contrast", { ...dark, tint: night, alpha: 0.92, brightness: 0.22, sheen: 0 }],
  ["held", "any glass, light, more contrast", { ...light, tint: white, alpha: 0.95, brightness: 1.06, sheen: 0 }],
  ["held", "glass-photo, more contrast", { texts: ivory, tint: night, alpha: 0.85, brightness: 0.85, sheen: 0 }],
  // Clear: reported only.
  ["clear", "glass-chrome, dark", { ...dark, tint: white, alpha: 0.02, brightness: 1, sheen: 0.05 }],
  ["clear", "glass-chrome, light", { ...light, tint: white, alpha: 0.15, brightness: 1.06, sheen: 0.08 }],
  ["clear", "glass-track (tab bar), dark", { ...dark, tint: white, alpha: 0.04, brightness: 1, sheen: 0.05 }],
  ["clear", "glass-track (tab bar), light", { ...light, tint: slate, alpha: 0.12, brightness: 1.06, sheen: 0.08 }],
  ["clear", "glass-photo (plus text-on-photo shadow)", { texts: ivory, tint: night, alpha: 0.12, brightness: 0.85, sheen: 0.05 }],
];

// The prominent button: its face is the backdrop run through the tint, so
// every backdrop colour is tried, not only white and black.
const prominent = [
  [
    "prominent button, dark (sand, dark text)",
    hex("#14100a"),
    chain([["grayscale"], ["contrast", 0.2], ["brightness", 1.2], ["sepia"], ["saturate", 1.75], ["brightness", 1.2]]),
  ],
  [
    "prominent button, light (bronze, light text)",
    hex("#fffaf0"),
    chain([["grayscale"], ["contrast", 0.2], ["brightness", 0.4], ["sepia"], ["saturate", 2.5], ["brightness", 1.32]]),
  ],
];
const backdrops = [
  ["white", [1, 1, 1]],
  ["black", [0, 0, 0]],
  ["mid grey", [0.5, 0.5, 0.5]],
  ["red", [1, 0, 0]],
  ["green", [0, 1, 0]],
  ["blue", [0, 0, 1]],
];

let failed = false;

for (const [kind, name, { texts, ...params }] of glass) {
  const rows = [];
  for (const [label, backdrop] of backdrops.slice(0, 2)) {
    for (const [text, colour] of Object.entries(texts)) {
      const value = Math.min(
        ...[0.9, 1.02].map((contrast) => ratio(colour, composite({ ...params, contrast, backdrop }))),
      );
      const low = value < 4.5;
      if (low && kind === "held") failed = true;
      rows.push(`${text} over ${label}: ${value.toFixed(2)}${low ? (kind === "held" ? "  < 4.5 FAIL" : "  < 4.5") : ""}`);
    }
  }
  console.log(`[${kind}] ${name}\n  ${rows.join("\n  ")}`);
}

for (const [name, ink, tint] of prominent) {
  const rows = backdrops.map(([label, backdrop]) => {
    const value = ratio(ink, tint(backdrop));
    if (value < 4.5) failed = true;
    return `label over ${label}: ${value.toFixed(2)}${value < 4.5 ? "  < 4.5 FAIL" : ""}`;
  });
  console.log(`[held] ${name}\n  ${rows.join("\n  ")}`);
}

if (failed) process.exitCode = 1;
