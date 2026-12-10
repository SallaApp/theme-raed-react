# @salla.sa/theme-raed

React storefront theme starter kit for [Salla](https://salla.sa) stores —
built with TanStack Start and Vite, rendered server-side in workerd via
`@salla.sa/twilight-theme-engine`.

## Quick start

You need pnpm 10 and Node.js 22 (22.22.2 or later), 24 (24.15.0 or later) or 26+.

Scaffold a new theme with the Salla CLI:

```bash
npx @salla.sa/cli@beta theme create
```

Or work directly inside a copy of this package:

```bash
pnpm install
pnpm dev
```

Running `salla theme dev` writes a `.env` with `VITE_STORE_DOMAIN`
(defaults to the demo store), which points the dev server at your store's data,
and `VITE_TWILIGHT_URL`, the fallback twilight SDK build used only when the
store's settings don't pin a release (`theme.twilight.version`).

## Scripts

| Script                | Description                         |
| --------------------- | ----------------------------------- |
| `pnpm dev`            | Start the Vite dev server (workerd) |
| `pnpm build`          | Production build                    |
| `pnpm preview`        | Preview the production build        |
| `pnpm typecheck`      | TypeScript type checking            |
| `pnpm test`           | Run the test suite (Vitest)         |
| `pnpm check:manifest` | Validate `twilight.json`            |

## Color schemes

Merchants pick a color scheme in the store design studio. The store color comes first and is the
merchant's own; the theme declares the rest in `twilight.json` under `identity.colors`
(up to 15 colors and 5 schemes). Raed declares three:

| Color id     | Merchant sees              | What it paints in Raed                                        |
| ------------ | -------------------------- | ------------------------------------------------------------- |
| `background` | لون خلفية المتجر (أساسي)   | The page background                                           |
| `surface`    | لون خلفية المتجر (ثانوي)   | The header, product cards, menus and popups (`bg-white`, `bg-surface`) |
| `text`       | لون النصوص                 | Headings and text                                             |

Lines, muted text, the gray scale and the footer are mixed from `background` and `text`, so they
follow any scheme, light or dark. Dark mode keeps the theme's own dark colors.

How a scheme reaches the page: the store sends the active one as the `color_scheme` setting
(`{ id: hex }`), `app/lib/storePalette.ts` turns it into `--palette-*` CSS variables,
`StorePalette` writes them before the header, and `app/styles/01-settings/global.scss` reads them
with the theme's own color as the fallback. Salla web components and form fields paint their own
colors, so `app/styles/05-utilities/store-palette.scss` maps them onto the scheme.

**Add a color** (example: a header background):

1. Declare it in `twilight.json`:
   ```json
   { "id": "header_bg", "type": "string", "format": "color", "label": "لون الهيدر", "value": "#ffffff" }
   ```
2. Add it to `PALETTE_DEFAULTS` and give it a block in `paletteVars` (`app/lib/storePalette.ts`):
   ```ts
   const header = colorOf(colors, 'header_bg');
   if (!isDefault(header, 'header_bg')) vars['--palette-header'] = channels(header);
   ```
3. Read it in `light-color-tokens` (`global.scss`) with today's value as the fallback, then use it:
   ```scss
   --theme-header: var(--palette-header, 255 255 255);
   .site-header { background: rgb(var(--theme-header)); }
   ```

**Don'ts**

- Don't rename or remove a color id once the theme is published: merchants' saved schemes use it.
- Don't let the first scheme in `values` differ from the field defaults. A store that never picked
  a scheme gets the first one, so it must look like the theme does today.
- Don't hard-code light colors (`bg-[#f4f7f2]`, `#fff`) in styles a scheme should reach. Use
  `bg-page`, `bg-surface`, `text-main`, `text-muted`, `border-line` or a token.
- Don't declare a color with the id `primary` unless the scheme should replace the store color.
- Order matters: the studio shows the store color and your first 3 colors on each scheme.

## Deployment

Salla builds and publishes your theme on its own infrastructure — push to your
theme repository and the platform takes it from there. No deploy configuration,
credentials, or server runtime settings ship with this starter kit.
