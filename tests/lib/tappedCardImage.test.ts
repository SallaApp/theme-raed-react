import { describe, expect, it } from 'vitest';
import { rememberCardImage, tappedCardImage } from '../../app/lib/tappedCardImage';

function card({ loaded = true, currentSrc = 'https://cdn.test/width=450/a.jpg' } = {}) {
  const el = document.createElement('div');
  el.innerHTML = '<div class="s-product-card-image"><img src="https://cdn.test/a.jpg"></div>';
  const img = el.querySelector('img') as HTMLImageElement;
  Object.defineProperties(img, {
    complete: { value: loaded },
    naturalWidth: { value: loaded ? 450 : 0 },
    currentSrc: { value: currentSrc },
  });
  return el;
}

describe('tappedCardImage', () => {
  it('gives the file the card drew, to that product only', () => {
    rememberCardImage(42, card());
    expect(tappedCardImage('42')).toBe('https://cdn.test/width=450/a.jpg');
    expect(tappedCardImage(7)).toBeUndefined();
    expect(tappedCardImage(undefined)).toBeUndefined();
  });

  it('falls back to the image address when the browser picked no candidate', () => {
    rememberCardImage(42, card({ currentSrc: '' }));
    expect(tappedCardImage(42)).toBe('https://cdn.test/a.jpg');
  });

  it('forgets the last photo when the tapped card has none loaded', () => {
    rememberCardImage(42, card());
    rememberCardImage(42, card({ loaded: false }));
    expect(tappedCardImage(42)).toBeUndefined();
    rememberCardImage(42, document.createElement('div'));
    expect(tappedCardImage(42)).toBeUndefined();
  });
});
