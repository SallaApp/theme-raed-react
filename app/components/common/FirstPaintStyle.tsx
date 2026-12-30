/**
 * Puts the sheet where it used to be printed: in the <head>, after the header's own CSS and
 * before the merchant's custom CSS, which has to keep winning.
 */
const MOVE_TO_HEAD = `(function(s){var d=s.parentNode,c=d.querySelector('style'),a=document.querySelectorAll('head style[data-href="salla-critical-css"],head style[data-first-paint]');if(c&&a.length)a[a.length-1].after(c);s.remove()})(document.currentScript)`;

/**
 * First-screen CSS printed after the store's name instead of in the <head>. Readers that take only
 * the start of a page (AI agents) then get the `<h1>` before 200 KB of CSS, and a browser has the
 * sheet before it reaches the markup that needs it.
 *
 * Server only: pass an empty string in the browser. React leaves the printed markup alone, and a
 * page opened by client-side navigation has the full stylesheet already.
 */
export function FirstPaintStyle({ css }: { css: string }) {
  return (
    <div
      hidden
      suppressHydrationWarning
      dangerouslySetInnerHTML={{
        __html: css && `<style data-first-paint>${css}</style><script>${MOVE_TO_HEAD}</script>`,
      }}
    />
  );
}
