const fs = require('fs');
const path = require('path');

// In the monorepo the installed engine links to the live package, whose dist a
// rebuild rewrites under a running dev server; scan its source there instead.
const engineSrc = path.join(__dirname, '../theme-engine/src');
const engineContent = fs.existsSync(engineSrc)
  ? `${engineSrc}/**/*.{js,ts,jsx,tsx}`
  : './node_modules/@salla.sa/twilight-theme-engine/dist/**/*.js';

/*
 * Only what this theme adds to, or changes from, the Salla preset
 * (`@salla.sa/twilight-tailwind-theme`, in `plugins`). The preset already gives
 * the `font-sans`/`font-primary` families, the `primary`, `primary-d`, `primary-l`
 * and `primary-reverse` colours, `z-1`, `text-icon-lg`, `shadow-default`,
 * `ease-elastic`, the `xxs`/`xs` screens and the `slideUpFromBottom`/
 * `slideDownFromBottom` animations, so they are not repeated here.
 */
/** A colour read from an RGB-channels token in global.scss, opacity modifiers included. */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

// `gray-*` reads the --gray-* tokens, which flip in dark mode (global.scss). The
// engine's markup uses the same classes and this config compiles them, so it
// follows too.
const grays = Object.fromEntries(
  ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'].map((k) => [
    k,
    token(`gray-${k}`),
  ])
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  // The preset turns `important` on; this theme's CSS is written without it.
  important: false,
  content: [
    './app/**/*.{js,ts,jsx,tsx,scss,css}',
    engineContent,
    // SSR'd skeletons and wrapper markup carry `s-*` classes; scan the package that
    // renders them. Twilight web components ship their own CSS since 2.14.538
    // (SallaApp/twilight#2107), so the safelist is no longer compiled here.
    './node_modules/@salla.sa/twilight-components-react/dist/**/*.js',
  ],
  // `<Image objectFit>` builds these at runtime, out of the scanner's sight.
  safelist: ['object-contain', 'object-cover'],
  // The merchant's `dark_mode` setting, on <html> (__root.tsx): `dark` always,
  // `system` when the device prefers dark. Matches the tokens in global.scss.
  darkMode: [
    'variant',
    [
      '&:is([data-color-scheme="dark"] *)',
      '@media (prefers-color-scheme: dark) { &:is([data-color-scheme="system"] *) }',
    ],
  ],
  theme: {
    container: {
      center: true,
      padding: '10px',
      screens: {
        '2xl': '1280px',
      },
    },
    extend: {
      colors: {
        // The preset maps `dark` to var(--color-dark); this theme uses a fixed tone.
        dark: '#1D1F1F',
        danger: '#AE0A0A',
        'primary-dark': 'var(--color-primary-dark)',
        gray: grays,
        // Semantic colours for new code: they follow dark mode without `dark:`.
        page: token('theme-page'),
        surface: { DEFAULT: token('theme-surface'), alt: token('theme-surface-alt') },
        main: token('theme-main'),
        muted: token('theme-muted'),
        line: token('theme-line'),
        footer: token('theme-footer'),
      },
      // `bg-white` is the surface colour: white in light mode, dark in dark mode. It
      // covers the engine's markup too (about 130 `bg-white`s this config compiles).
      // `text-white` / `border-white` stay white; `bg-[#fff]` for a fixed white.
      backgroundColor: {
        white: token('theme-surface'),
      },
      // Sale prices and discounts are `text-red-800`, too dark to read on a dark
      // page: the text colour alone is a token (red-800 in light mode, a lighter red
      // in dark). `bg-red-800` sale badges keep their fixed red under white text.
      textColor: {
        red: { 800: token('theme-sale') },
      },
      spacing: {
        62: '248px',
        100: '28rem',
      },
      // The theme's one corner radius: `rounded`, and `--s-radius` in
      // app/styles/01-settings/global.scss, which Salla's web components and the
      // buy-now and Apple Pay buttons read.
      borderRadius: {
        DEFAULT: '16px',
        large: '22px',
      },
      fontSize: {
        'title-size': '42px',
      },
      lineHeight: {
        12: '3rem',
      },
      boxShadow: {
        md: '5px 10px 99px #2B2D340D',
        huge: '0px 3px 6px #00000029',
      },
      width: {
        18: '4.5rem',
      },
      height: {
        banner: '200px',
        'lg-banner': '428px',
      },
      zIndex: {
        '-1': '-1',
      },
      transitionProperty: {
        height: 'height',
      },
    },
  },
  corePlugins: {
    outline: false,
  },
  plugins: [require('@salla.sa/twilight-tailwind-theme'), require('@tailwindcss/forms')],
};
