import { describe, it, expect } from 'vitest';
import { pdpLayoutOf } from '../../app/lib/pdpLayout';

describe('pdpLayoutOf', () => {
  it('keeps the classic page unless the new one is chosen', () => {
    for (const setting of [undefined, '', 'anything else', 'classic', [{ value: 'classic' }]]) {
      expect(pdpLayoutOf(setting)).toBe('classic');
    }
  });

  it('reads the new design from a string or a dropdown value', () => {
    expect(pdpLayoutOf('new')).toBe('new');
    expect(pdpLayoutOf([{ value: 'new' }])).toBe('new');
  });
});
