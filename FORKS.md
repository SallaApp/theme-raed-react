# Engine forks

These theme components are copies of engine components, changed for Raed. The engine does not
update them, so each upgrade of `@salla.sa/twilight-theme-engine` can leave them behind. This file
records where each one came from, so you can see what changed upstream.

**Base** is the engine version in the repo when the fork was last edited. It is the oldest
upstream change the fork might have taken in, not proof that it was synced then.

| Fork (`app/components/…`)     | Engine source (`tailwind/…` in the engine)    | Wired in by                                        | Base   | What the fork changes                                                                                      |
| ----------------------------- | --------------------------------------------- | -------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| `product/ProductPage.tsx`     | `routes/product/ProductPage.tsx`              | `app/routes/$slug.p$id.tsx`                        | 1.0.249 | Renders the forks below and the theme `ProductsSlider`; drops the store-wide testimonials block; related products + comments use a large `RenderWhenVisible` `rootMargin` so fetch/growth happen below the viewport (CLS); both wait in `common/RenderWhenSettled.tsx` until the page above them has its final height; `<SallaComments hideWhenEmpty>` hides the reviews block when it has no comments and no form |
| `product/ProductDetails.tsx`  | `components/product/ProductDetails.tsx`       | `ProductPage`                                      | 1.0.85 | Flat data-column blocks (no card background, rounding or padding); description YouTube iframes show as a click-to-play thumbnail (`lib/descriptionVideos.ts`); the brand logo is contained through `<Image objectFit>`; a zero price shows "-" when the store asks for it (`show_price_as_dash`, `product/PriceAmount.tsx`)                                          |
| `product/ProductGallery.tsx`  | `components/product/ProductGallery.tsx`       | `ProductPage`                                      | 1.0.89 | Thumbs use `slidesPerView: 'auto'`; `<SallaMetadata>` renders under the slider; `slider_background_size` reaches `<Image>` as `objectFit` (default `contain`); slides, poster and thumbs pass `width`/`height` to `<Image>` so the CDN resizes them and the box is reserved (RI-27485); a tap on a slide never follows its `href` to the bare file, where the store's content protection doesn't run; the poster shows the tapped card's photo (the file the card drew, `lib/tappedCardImage.ts`) behind it and stays until the slide's own image is decoded (no grey flash) |
| `product/AddToCartForm.tsx`   | `components/product/AddToCartForm.tsx`        | `ProductPage`                                      | 1.0.78 | `flex-col gap-8` form with flat sections; sticky bar is transparent in the page and takes the surface colour when it floats on phones, and slides in on hydration (`is-visible`); options in the collapsible `common/ProductOptionsPanel.tsx`; a zero price shows "-" when the store asks for it (`show_price_as_dash`, `product/PriceAmount.tsx`)                                      |
| `product/ProductListPage.tsx` | `routes/product-listing/ProductListPage.tsx`  | `registry` `product:list-page` in `app/router.tsx` | 1.0.149 | Pill toolbar (count, grid/list switch, sort), desktop "hide filters" toggle, preferences in `localStorage`; fetched pages emit `products.fetched` through `lib/productsFetched.ts` (the engine helper is not exported); the brand header lives in `product/BrandHeader.tsx` and wraps the rich-text description in a `<div>`, not the engine's `<p>`, which split it and broke hydration (TD-17818); the category store reviews render in the home `TestimonialsCarousel` (`product/CategoryTestimonials.tsx`) instead of the engine `Testimonials` (`<salla-reviews>`) |
| `cart/CartPage.tsx`           | `routes/cart/CartPage.tsx`                    | `app/routes/cart.tsx`                              | 1.0.180 | Column-heading row above the items; renders the `CartItem` fork; an error state with retry instead of a skeleton that never ends when the cart can't be loaded; a cart the API answers 404 for calls `salla.cart.reset()` and shows empty |
| `cart/CartItem.tsx`           | `components/cart/CartItem.tsx`                | `CartPage`                                         | 1.0.64 | Flat row, no "Total:" label, trash icon at row end, React quantity stepper; options in the collapsible `common/ProductOptionsPanel.tsx`                                 |
| `page/PageSingle.tsx`         | `routes/page/PageSingle.tsx`                  | `app/routes/$slug.page-$id.tsx`                    | 1.0.78 | `customised` pages render only the `information_page.information_page` hook; comments respect page_feedback_enabled and reload by page id                                |
| `home/FixedProducts.tsx`      | `components/home/FixedProducts.tsx`           | `registerHomeComponents` in `app/router.tsx`       | 1.0.47 | Same markup, uses the theme `ProductCard`, shows the block's `limit` products instead of always 4, a store-wide horizontal `product_card_layout` beats `vertical_fixed_products`, which beats the block's `isVertical` (the engine reads `isVertical` first); its loading placeholder has the block's own title, card layout and `limit`, not always 4 vertical cards        |
| `home/LatestProducts.tsx`     | `components/home/LatestProducts.tsx`          | `registerHomeComponents` in `app/router.tsx`       | 1.0.139 | Same markup, uses the theme `ProductCard` (the no-blocks home fallback)                                     |
| `home/Testimonials.tsx`       | `components/home/Testimonials.tsx`            | `registerHomeComponents` in `app/router.tsx`       | 1.0.221 | The store's own reviews (`testimonial` block) in the `custom-testimonials` cards (`TestimonialsCarousel`, `hooks/useStoreReviews.ts`) instead of `<salla-reviews>` (a centred Swiper with one wide slide); same `reviews` request and block settings, cards of its own while they load (`TestimonialsSkeleton`), keeps the review JSON-LD, "View All" goes to `/testimonials` |
| `layout/PageAdvertisements.tsx` | `components/layout/PageAdvertisements.tsx` | `layout/Header.tsx` | 1.0.139 | The theme editor preview keeps each ad's pages (the engine shows every ad on every page there); page slug read from the router matches |
| `layout/Footer.tsx` | `components/layout/Footer.tsx` | `layout/ThemeLayout.tsx`, `layout/MobileAccountSheet.tsx` | 1.0.139 | Columns layout: a "Contact us" column (`<salla-contacts>` list) replaces the phone / email row under the description; the "Important links" column hides when the footer menu is empty; the lazy tax-certificate `ImageModal` has its own `<Suspense>`, which `ThemeLayout` needs because it renders the footer outside any boundary; the description and badge labels use `opacity-90` (4.5:1 contrast) and the column headings are `aria-level={2}` |

## Upgrading the engine

The engine package ships each component's source as `tailwind/<path>.tsx.txt`, under the path in
**Engine source**. For each fork, compare that file between **Base** and the new version and port
what applies:

```bash
for v in 1.0.86 1.0.90; do
  mkdir -p engine-$v && tar -xzf "$(npm pack @salla.sa/twilight-theme-engine@$v --silent)" -C engine-$v
done
diff -u engine-1.0.86/package/tailwind/routes/product/ProductPage.tsx.txt \
  engine-1.0.90/package/tailwind/routes/product/ProductPage.tsx.txt
```

Then set **Base** to the new version. Packages before 1.0.86 have no source copy, so for an older
**Base** compare the fork with the 1.0.86 source in full.

## Adding a fork

Add a row here, and say at the top of the file's doc comment what differs from the engine. Fork
only when a hook slot, the `registry`, or a home-component key can't do the job: every fork is
code you now maintain by hand. See
[Fork a built-in route](https://docs.salla.dev/twilight/react/recipes/fork-a-built-in-route).
