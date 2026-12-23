# Glassy UI (copied code)

The files in this folder are [Glassy UI](https://glassyui.com/) registry items
(upstream `alexburlis/glassyui`, package version 0.1.0), copied in on
2026-12-14. They are MIT licensed; the notice is in `LICENSE` and must stay
with the code. Why and how the app uses them is in ADR-015 and ADR-016
(`docs/DECISIONS.md`).

| Item | Files | How it got here |
| --- | --- | --- |
| `glass-surface` | `glass-surface.tsx`, `glass-provider.tsx`, `liquid.css`, `lib/*` (shared) | `npx shadcn@4.14.1 add @glassyui/glass-surface` |
| `glass-button` | `glass-button.tsx` | Copied verbatim from the registry JSON |
| `glass-segmented-control` | `lib/liquid-motion.ts` only | Copied verbatim from the registry JSON; the CLI later found it identical |
| `glass-switch` | `glass-switch.tsx` | `npx shadcn@4.14.1 add @glassyui/glass-switch` (added `@radix-ui/react-switch`) |

Behind a proxy, run the CLI with `NODE_USE_ENV_PROXY=1`.

Rules:

- `styles/liquid.css` is trimmed while building (`scripts/trim-glass-css.mjs`,
  ADR-027): a rule stays if every `lg-…` class it needs is named somewhere in
  `src`. Write such names out in full, never built from pieces.
- **Do not edit these files.** A re-install overwrites them. Adapt the glass
  outside the folder instead: colours in `src/app/globals.css` (the
  `--glass-*` tokens, the `--lg-*` mapping and the `glass-*` utilities), usage
  in `src/shared/ui/` (`glass.tsx` for `GlassPlate`, `button.tsx` for
  `GlassButton`, `liquid-group.tsx` for the droplet).
- Use `GlassPlate`, `Button` and `LiquidGroup`, not `GlassSurface`,
  `GlassButton` or `useLiquidIndicator`, in app code. `GlassSwitch` is used
  directly.
- `src/types/view-timeline.d.ts` supplies a DOM type the refraction hook
  needs; keep it until TypeScript's DOM types include `ViewTimeline`.
- Before re-installing a newer version, read its CHANGELOG, re-add every item
  above, then check in both themes: the tab bar and its droplet, a sand and a
  clear button, a segmented switch, the Map tab controls and layers sheet, a
  toast and a photo label. Run `node scripts/glass-contrast.mjs`.
