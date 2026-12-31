// Tailwind for critical-header.scss: only what the header itself uses.
const home = require('./critical.tailwind.cjs');

module.exports = {
  ...home,
  content: [
    './app/components/layout/{Header,HeaderMainMenu,HeaderNav,HeaderTopnav,PageAdvertisements,ColorSchemeToggle}.tsx',
    './app/components/common/StoreLogo.tsx',
    './app/components/layout/ThemeLayout.tsx',
  ],
  // In the SDK's server placeholders for the menus and the icons, and on the logo.
  safelist: [
    's-skeleton-pulse',
    's-skeleton-menu-columns',
    's-skeleton-circle-default',
    'rounded-full',
    'rounded-md',
    'object-cover',
  ],
};
