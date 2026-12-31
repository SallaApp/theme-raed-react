import { describe, it, expect } from 'vitest';
import { telegramName } from '../../app/lib/telegramName';

describe('telegramName', () => {
  it.each([
    ['https://t.me/acme_store', 'acme_store'],
    ['http://www.t.me/acme_store', 'acme_store'],
    ['t.me/acme_store', 'acme_store'],
    ['@acme_store', 'acme_store'],
    ['acme_store', 'acme_store'],
    // An invite link: the rest of the address has to stay whole.
    ['https://t.me/+AbC_123', '+AbC_123'],
    ['https://t.me/joinchat/AbC', 'joinchat/AbC'],
    // Nothing to shorten.
    ['https://t.me/', 'https://t.me/'],
    ['https://example.com/acme', 'https://example.com/acme'],
  ])('%s → %s', (value, name) => {
    expect(telegramName(value)).toBe(name);
  });
});
