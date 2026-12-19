# Design system

Dark-first luxury: night-navy surfaces, one warm sand accent, Gulf teal reserved
for "live / available" signals. The light theme is a warm paper counterpart, not
an inversion. Tokens are defined in `src/app/globals.css`; this file explains
how to use them.

## Colour tokens

Use the Tailwind names. Never hard-code a hex value in a component.

| Tailwind class            | Variable               | Dark      | Light     | Use                                  |
| ------------------------- | ---------------------- | --------- | --------- | ------------------------------------ |
| `bg-background`           | `--background`         | `#060a13` | `#faf7f1` | Page                                 |
| `text-foreground`         | `--foreground`         | `#f3eee4` | `#0b1220` | Primary text                         |
| `bg-card`                 | `--surface`            | `#0d1422` | `#ffffff` | Cards, sheets, inputs                |
| `bg-raised` / `bg-muted`  | `--surface-raised`     | `#141d2f` | `#f1ebdf` | Raised or pressed surface            |
| `text-muted-foreground`   | `--muted-foreground`   | `#8e99ae` | `#566072` | Secondary text                       |
| `border-border`           | `--border`             | `#1f2a40` | `#e2dac9` | Decorative dividers only             |
| `border-input`            | `--input`              | `#52638a` | `#978e7a` | Outline of a control                 |
| `bg-primary` / `text-primary` | `--primary`        | `#d9b36c` | `#7d5f27` | The single accent, primary action    |
| `bg-primary-hover`        | `--primary-hover`      | `#ebcb8b` | `#6b5120` | Hover and pressed accent             |
| `text-primary-foreground` | `--primary-foreground` | `#14100a` | `#fffaf0` | Text on the accent                   |
| `text-signal`             | `--signal`             | `#3fb8af` | `#17786f` | Live, available, online              |
| `text-destructive`        | `--destructive`        | `#ff9585` | `#b3261e` | Errors                               |
| focus outline             | `--ring`               | `#ebcb8b` | `#7d5f27` | `:focus-visible`                     |

Brand constants do not change with the theme and are for surfaces that must
stay night navy (splash, icons, auth artwork): `brand-night`,
`brand-night-raised`, `brand-sand`, `brand-sand-bright`, `brand-ivory`,
`brand-mist`, `brand-teal`.

### Contrast (WCAG 2.x, calculated from the hex values)

|                               | Dark    | Light   |
| ----------------------------- | ------- | ------- |
| foreground on background      | 17.12   | 17.51   |
| muted-foreground on background| 6.90    | 5.93    |
| muted-foreground on surface   | 6.42    | 6.34    |
| primary on background         | 10.01   | 5.55    |
| primary-foreground on primary | 9.58    | 5.70    |
| destructive on background     | 9.32    | 6.11    |
| signal on background          | 8.19    | 4.97    |

Rules that follow from this:

- `--border` is about 1.3:1 and is decoration. Anything that marks the edge of
  an interactive control uses `border-input`, which holds 3:1.
- In the light theme `text-muted-foreground` on `bg-raised` is 5.34:1; do not go
  lighter than that for text.
- Do not use `text-signal` for body-size text on `bg-raised` in the light theme
  without checking it.

## Theme

`data-theme` on `<html>` selects the theme and is set before paint by the boot
script; default is dark. `dark:` is a custom variant bound to that attribute,
not to the OS setting. To pin a subtree, put `data-theme="dark"` on it.

## Type

| Role     | Family           | Class          | Notes                                         |
| -------- | ---------------- | -------------- | --------------------------------------------- |
| Display  | Instrument Serif | `font-display` | Weight 400 only, no italic is loaded          |
| Text, UI | Manrope          | `font-sans`    | Variable weight                               |

- Screen titles: `font-display text-[2.5rem] leading-[1.05] text-balance`.
- Body: default size, `text-pretty`, `text-muted-foreground` for supporting copy.
- Inputs are 16 px or iOS zooms the page on focus.

## Layout and touch

- Phone first. Content columns are `max-w-sm` (forms) or `max-w-lg` (screens).
- Controls are 48 px tall (`h-12`); every touch target is at least 44 × 44 px.
  Small text buttons reach it with `min-h-11 min-w-11` and negative margin.
- Safe areas: `pt-safe`, `pb-safe`, `px-safe`, `top-safe`. Each keeps a minimum
  padding on devices without insets, so use them instead of plain padding on
  screen edges.
- Tab screens are wrapped in `Screen`, which adds `pb-tabbar` so content clears
  the fixed tab bar (`--tabbar-height` plus the home-indicator inset).
- A horizontal rail bleeds to the screen edges with `mx-safe-bleed` +
  `px-safe` + `scroll-px-safe`; use the `Rail` component rather than
  repeating those.
- Full-height screens use `h-dvh`. Phones in landscape are too short for that:
  the `short:` variant (`max-height: 520px`) lets the page scroll instead.
- Logical properties only (`ps-`, `pe-`, `ms-`, `me-`, `border-e`, `start-`,
  `end-`). Directional icons get `rtl:rotate-180`.
- Radius: buttons, switches, chips and segmented controls are capsules
  (`rounded-full`, ADR-016); `rounded-xl` inputs, `rounded-2xl` cards and
  toasts, `rounded-3xl` hero surfaces and sheets.
- Horizontal carousels are native scroll-snap tracks with `scrollbar-none`, so
  swiping has the platform's own momentum. From `lg` up a rail becomes a grid.
- Width caps: `max-w-6xl` for tab screens, `max-w-3xl` for detail screens,
  `max-w-2xl` for settings-like screens.

## Motion

- `animate-rise` for content entering, `animate-rise-glass` for glass entering
  (it moves without fading: a fade would hide the blur until it ends),
  `animate-radar-sweep` and `animate-radar-blip` for the emblem. Easing:
  `--ease-out-quart`; Glassy's own motion uses `--lg-ease-out`.
- The droplet (see Glass) is Glassy's spring: it lifts, stretches toward the
  new option and lands with a small bounce. Dialog sheets slide up on open and
  down on close.
- Colour and opacity transitions are 200 ms.
- `prefers-reduced-motion` collapses all animation and transition durations
  globally; the radar is shown still. Scripted scrolling must check the media
  query itself (see `onboarding-flow.tsx`).

## Native feel

Set globally in `globals.css`: no tap highlight, `touch-action: manipulation`
on controls, no document rubber-banding, `viewport-fit=cover`. Keep new screens
consistent with that: no hover-only affordances, no layout shift when state
changes (reserve the space, as the onboarding header does for "Skip").

## Navigation

- Five tabs, icon plus label, the current one in `text-primary` with a heavier
  icon stroke and `aria-current="page"`, sitting in the glass droplet. The Map
  tab is the middle tab; its icon is always sand (ADR-016).
- Below `lg` the bar is a glass capsule floating above the bottom edge; a
  finger can drag the droplet along it. From `lg` it is a vertical capsule on
  the start edge (6rem column) and screens get `lg:ps-24`.
- A tapped tab shows as current at once, before the route loads, so the
  droplet moves with the finger. Tapping the current tab scrolls to the top.
- Detail screens have no tab bar and start with `BackButton`.

## Sand is for one thing per screen

Sand glass (the `default` button, Glassy's prominent button) marks the single
primary action. Selected states that are not actions do not use sand fill:
single-choice options (segmented controls, chip rows, tabs) sit in the white
glass droplet; multi-choice chips are tinted `border-primary bg-primary/10
text-primary`. Three filled sand chips in a row made the search screen shout,
which is why chips are tinted. The Map tab's icon is the one sand mark in the
tab bar.

## On photos

Anything drawn over a photo uses the fixed brand colours, not theme tokens,
because the photo does not change with the theme: labels and round controls
are clear night glass (`GlassPlate material="photo"`, see Glass below) with
`text-brand-ivory` and `text-on-photo` (a soft night shadow on the text and
icons), a scrim is `from-brand-night/90`. The teal dot marks what
a home looks out on ("Burj Khalifa view"), the same callout the onboarding
scenes use.

- Photo frames set the aspect ratio and a `bg-raised` placeholder: 4:3 for a
  home, 4:5 for an area tile, 16:10 for a project.
- Render photos with `ListingPhoto` and give it an honest `sizes`.
- Prices are set in the display face (`font-display`), a size up from the
  title, with the rent period in small sans beside them.

## The map and the 3D city

**The Map tab is always light** (ADR-013), whatever the app theme: the page
and the explorer pin `data-theme="light"`, so cards, sheets and controls over
the map use light tokens. The ground is satellite imagery; the vector layers
over it stay thin. The tab bar keeps the app theme.

Map tokens are defined once in `:root`, not per theme:

| Token | Value | Use |
| --- | --- | --- |
| `--map-land` | `#e9e3d6` | Shown while imagery loads, and as the 3D globe colour |
| `--map-road` | `#ffffff` | Main roads, at 45% opacity over imagery |
| `--map-road-major` | `#f4d797` | Motorways |
| `--map-building` | `#f1ede4` | 3D buildings (82% opacity; 38% while a building is focused) |
| `--map-label` / `--map-label-strong` | `#ffffff` | Place names; names over data |
| `--map-halo` | `#0b1220` | Dark halo so white text reads on any photo |
| `--map-highlight` | `#f2c66d` | Bright sand that reads on photos: community outlines, listed floors |

- **Sand means homes or selection.** Clusters, home pins and the selected
  building are `--primary`; community outlines and listed floors use the
  brighter `--map-highlight` because dark sand disappears on imagery.
- **Teal means places, apartments and "low".** Amenity badges, apartment
  markers and their view cones, the low end of the density and price ramps.
  The singled-out apartment's cone switches to bright sand (`--map-highlight`)
  with a white rim; the other cones drop to a faint trace.
- **Apartments on a building** (ADR-014): a sand band around each listed
  floor, a small marker on the facade at window height, and a flat
  translucent cone from that point in the direction the windows face. Cones
  are 60° wide and 320 to 900 m long (longer from higher floors). Every
  apartment with a known facing has an eye button in the building sheet;
  never fade other towers to reveal a cone: cones show through them, hatched
  and fainter where a tower stands in front (ADR-014). Singling out an
  apartment swings the camera to see its cone side-on, a little from above;
  pressing it moves that apartment to the top of the sheet with "Faces
  north-east, towards Burj Khalifa".
- Ramps go teal, sand, then deeper sand (`--primary-hover`). Never end a ramp on
  the foreground colour: in the light theme it reads as black blots.
- Floating controls on the map are clear light glass (`GlassPlate
  material="control"`, see Glass below), the layers button a round glass
  button. Buy/Rent sits top start, Map/3D city top end, search and layers above
  them.
- The selection sheet is non-modal (the map stays usable), above the tab bar
  on phones, at the start side from `lg`, on sheet glass. Fly-to that opens a
  sheet aims the target above it (`aboveSheet`).
- MapLibre's bottom controls are lifted above the tab bar by an unlayered rule
  on `[data-map-canvas]` in `globals.css`: a Tailwind class loses to
  MapLibre's own unlayered CSS.
- The first view is Downtown Dubai, zoom 15.3, tilted 58° and looking
  north-east. Selecting a building flies to zoom 15.3 at 50° tilt, with the
  target a little above centre so the sheet doesn't hide it.
- The 3D city is daylight: sky atmosphere, satellite ground, white massing.
- 3D labels: name on the first line, "N for sale" / "N to rent" on the second.
  Overlapping labels hide; pins stay.
- Data credits stay visible in both views: a compact attribution control on the
  2D map and a credits block on the 3D city.

## Glass

Liquid glass is the material of everything that floats or that a finger
works (ADR-015, ADR-016): the tab bar, buttons, switches, segmented controls,
chip rows, the Map tab's controls, toasts, sheets and dialogs, and labels and
round buttons on photos. Content stays solid: cards, photos, text blocks, form
fields.

The material is [Glassy UI](https://glassyui.com/) (copied into
`src/components/glassyui/`, do not edit) with our colours. Three ways in:

- **Surfaces**: `GlassPlate` from `components/ui/glass`, placed first inside
  the element that should be glass:

  ```tsx
  <div className="relative isolate rounded-2xl px-3 py-2">
    <GlassPlate material="control" />
    …content…
  </div>
  ```

- **Buttons**: `Button` is Glassy's `GlassButton` (see Components). Do not put
  a plate behind a button.
- **The droplet**: `LiquidGroup` from `components/ui/liquid-group`, for a set
  where one option is current. Each option spreads `liquidItem(selected)` and
  adds `liquidItemClass`, plus `liquidSelectedClass` when selected (from
  `lib/liquid`), so its own highlight steps aside once the droplet is ready:

  ```tsx
  <LiquidGroup track draggable className={segmentedListClass}>
    {options.map((option) => (
      <Link key={option.value} {...liquidItem(option.selected)} className={…}>
        {option.label}
      </Link>
    ))}
  </LiquidGroup>
  ```

  `track` adds the glass well (segmented switches); `draggable` lets a finger
  drag the droplet (not on rows that scroll sideways); `as="ul"` for lists.
  The selection stays where it lives (URL, route, store); the group only
  watches `data-state`.

| Material  | Use                                    | Glassy preset | Tint            |
| --------- | -------------------------------------- | ------------- | --------------- |
| `bar`     | Tab bar                                | standard      | `glass-track`   |
| `control` | Search, legend and notes on the map    | control, lens | `glass-chrome`  |
| `track`   | The well of a segmented switch         | control, lens | `glass-track`   |
| `sheet`   | Dialog sheets, the map selection sheet | standard      | `glass-sheet`   |
| `overlay` | Toasts                                 | standard      | `glass-overlay` |
| `photo`   | Labels and round buttons on photos     | subtle        | `glass-photo`   |

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--glass-tint` | white 2% | white 15% | Clear glass (`glass-chrome`), Glassy's veil |
| `--glass-backdrop-brightness` | 1 | 1.06 | How bright the backdrop shows through clear glass |
| `--glass-well` | white 4% | slate 12% | Tracks and the tab bar, so the white droplet shows |
| `--glass-sheet-tint` / `-brightness` | night 30% / 0.16 | white 87% / 1 | Glassy's slab: 3 px frost, the page shows through |
| `--glass-overlay-tint` / `-brightness` | surface 78% / 0.4 | white 87% / 1.06 | Toasts |
| `--glass-scrim` | black 45% | black 16% | Behind a modal sheet |
| `--glass-prominent-tint` | sand chain | bronze chain | Filters the backdrop into the sand button |
| `glass-photo` | night 12%, backdrop 0.85 | same | Fixed: photos do not change with the theme |

Glassy's own tokens (`--lg-foreground`, `--lg-accent`, `--lg-switch-on`,
`--lg-focus-ring`, `--lg-prominent-*`, …) are mapped to ours in `globals.css`,
so nothing in Glassy is blue. To change a tint, change a `--glass-*` token and
run the script.

With increased contrast every material turns nearly solid: 95% surface
(light), 92% night with the backdrop at 0.22 (dark), photo glass 85%. Under
reduced transparency or forced colours Glassy makes the glass opaque.

**Contrast.** `node scripts/glass-contrast.mjs` composes each material over a
pure white and a pure black backdrop. It fails if a held material drops below
4.5:1 and only reports the clear ones, which are clear by the founder's choice
(ADR-016):

| Held (enforced) | Worst case |
| --- | --- |
| Sheet and overlay, dark (muted text over white) | 4.52 |
| Sheet and overlay, light (sand text over black) | 4.52 |
| Any glass, increased contrast | 5.31 |
| Sand button label, dark / light, any backdrop | 9.21 / 5.64 |

| Clear (reported) | Over white | Over black |
| --- | --- | --- |
| Muted text on dark clear glass | 2.59 | 5.84 |
| Muted text on light clear glass | 5.82 | 1.60 |
| Ivory on photo glass (plus text shadow) | 1.50 | 15.28 |

So text on the tab bar and map controls reads well over the app's own pages
and the navy screens, and can wash out over a very bright photo (dark theme)
or a very dark patch of map (light glass). Raising `--glass-tint` toward
ADR-015's values (75% night, 88% white) restores 4.5:1 everywhere.

Rules:

- The plate goes first inside the element that should be glass. That element
  is positioned and a stacking context (`relative isolate`; a `fixed` element
  with a z-index already is) and carries the radius; the plate inherits it.
  Drop the element's own background, border and `backdrop-blur`: the plate
  supplies them, and a `backdrop-filter` on the element would blank the
  plate's blur.
- Never put a plate inside a `<button>`, `<a>` or `<p>`: it is a `div`. Put it
  beside the control in a wrapper that takes the position and the radius (see
  `SaveButton`).
- No ancestor of glass may have a `filter`, an `opacity` below 1, a `mask`, a
  `clip-path` or a `backdrop-filter`: the blur would show nothing behind it.
  Glass that enters uses `animate-rise-glass`, not `animate-rise` (a fade).
- A scrolling sheet keeps the plate on a wrapper that does not scroll, with
  the scrolling element inside it (see `SelectionSheet`).
- Glass over glass is allowed only where Glassy does it: buttons and the
  droplet on a sheet or track. Never stack two plates.
- Text on clear glass uses the theme's text colours; text on photos adds
  `text-on-photo`. Anything else, check with the script first.
- The lens (`control`, `track`, filled buttons) re-filters while the content
  behind moves. Keep it to small controls; never on a sheet or the tab bar.

## Components

Primitives live in `src/components/ui` (see ADR-006 in
[DECISIONS.md](./DECISIONS.md)).

- `GlassPlate`: the glass material behind a floating element (see Glass).
- `LiquidGroup` + `liquidItem`: the sliding glass droplet over a set of
  options (see Glass).
- `GlassSwitch` (`components/glassyui/glass-switch`): on/off. Put it inside a
  `<label>` with its text so the whole row is the target.

- `chipVariants`: 44 px capsule filter chip, translucent so the droplet shows
  through. Styling only, so it works on a `Link`. Single-choice rows go in a
  `LiquidGroup as="ul"`; multi-choice rows keep the sand tint and no droplet.
- `segmentedListClass` + `segmentedItemVariants`: two-or-three way capsule
  switch (Buy / Rent, Dark / Light) in a `LiquidGroup track draggable`.
  Options are buttons with `aria-pressed` or links with `aria-current`.
- `Rail` / `RailItem`: swipeable row that becomes a grid on large screens.
- `Screen`, `ScreenHeader`, `SectionHeader` (`components/layout`): the frame
  and headings every tab screen uses. Section headings are
  `font-display text-[1.75rem]`.
- Cards that open something are an `article` whose title link is stretched over
  the card (`after:absolute after:inset-0`); other controls on the card (the
  heart) sit above it with `z-10`. Do not nest a button inside a link.
- Empty states: an icon in a `bg-raised` circle, a display-face line saying
  what is missing, one line saying what to do, and at most one button.
- Loading: skeleton blocks in `bg-card` with `animate-pulse`, shaped like what
  replaces them. No spinners.

- `Button`: Glassy's glass button, a capsule (ADR-016). Variants `default`
  (sand glass, the one main action), `secondary` (clear glass with a lit rim),
  `ghost` (glass only while pressed), `link` (text, not glass); sizes `default`
  (48 px), `sm` (44 px), `icon` (44 px round). Use `asChild` to style a `Link`.
  Do not give a button its own radius, background or `backdrop-blur`.
- `Field` + `Label` + `Input`: `Field` renders the label, hint and error. The
  control itself must set `aria-describedby={fieldDescriptionId(id)}` and
  `aria-invalid` (see `sign-in-form.tsx`).
- Forms: React Hook Form with a Zod schema shared with the Server Action;
  errors appear under the field, a form-level error goes in `FormError`, and
  focus moves to the first invalid field.

## Copy

All user-facing text is in `src/i18n/messages/en.ts`. Plain words, sentence
case, no exclamation marks. Say what a control does ("Create account"), not
what it is. No arrows appended to links, no all-caps labels, no strings of
facts joined by middle dots. Plurals and other counted text are small functions
in the message file (`bedrooms(2)`), never string concatenation in a component.
If something is not built or not real (the live map, payments, sample
listings), the screen says so plainly.

## Skills

Three design skills are installed in `.claude/skills/` and should be consulted
before building or reviewing UI: `frontend-design` (direction and distinctive
visual design), `web-design-guidelines` (interface checklist), `ui-ux-pro-max`
(mobile and accessibility rules; its pre-delivery checklist is the one used to
review these screens).
