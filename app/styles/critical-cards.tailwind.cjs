// Tailwind for critical-cards.scss: only what a product card uses.
const home = require('./critical.tailwind.cjs');

const engine = home.content.find((path) => path.endsWith('/components/{layout,home}/**/*'));

module.exports = {
  ...home,
  content: [
    './app/components/product/{ProductCard,PriceAmount,WishlistHeartButton}.tsx',
    engine.replace('{layout,home}/**/*', 'product/ProductCard*'),
  ],
};
