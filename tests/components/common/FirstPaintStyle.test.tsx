import { afterEach, describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { act } from 'react';
import { FirstPaintStyle } from '../../../app/components/common/FirstPaintStyle';

const HEAD = '<style data-href="salla-critical-css">a{}</style><style id="merchant">b{}</style>';

/** Runs the scripts of the server's HTML, which `innerHTML` leaves alone. */
function open(html: string) {
  document.head.innerHTML = HEAD;
  document.body.innerHTML = `<div id="app">${html}</div>`;
  document.body.querySelectorAll('script').forEach((script) => {
    Object.defineProperty(document, 'currentScript', { value: script, configurable: true });
    new Function(script.textContent ?? '')();
  });
}
const sheets = () => [...document.head.querySelectorAll('style')].map((s) => s.textContent);

afterEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('FirstPaintStyle', () => {
  it("moves its sheets into the head in order, before the merchant's own CSS", () => {
    open(
      renderToString(<FirstPaintStyle css=".one{}" />) +
        renderToString(<FirstPaintStyle css=".two{}" />)
    );
    expect(sheets()).toEqual(['a{}', '.one{}', '.two{}', 'b{}']);
    expect(document.body.querySelector('style, script')).toBeNull();
  });

  it('hydrates over the moved sheet without dropping it', async () => {
    open(renderToString(<FirstPaintStyle css=".one{}" />));
    const errors: unknown[] = [];
    await act(async () => {
      hydrateRoot(document.getElementById('app')!, <FirstPaintStyle css="" />, {
        onRecoverableError: (error) => errors.push(error),
      });
    });
    expect(errors).toEqual([]);
    expect(sheets()).toEqual(['a{}', '.one{}', 'b{}']);
  });

  it('prints nothing on a page opened in the browser', () => {
    expect(renderToString(<FirstPaintStyle css="" />)).not.toMatch(/<style|<script/);
  });
});
