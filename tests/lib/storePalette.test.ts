// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { PALETTE_DEFAULTS, paletteCss, paletteVars } from '../../app/lib/storePalette';

describe('paletteVars', () => {
  it('sets nothing for a store that sends no scheme, or one at the theme defaults', () => {
    expect(paletteVars(undefined)).toEqual({});
    expect(paletteVars({})).toEqual({});
    expect(paletteVars({ primary: '#6d8f50', ...PALETTE_DEFAULTS })).toEqual({});
    expect(paletteVars({ background: '#FFF', text: '#231F1E' })).toEqual({});
  });

  it('mixes the surfaces, lines and muted text from the page and text colours', () => {
    const vars = paletteVars({ background: '#fff8f1', text: '#1c1917' });
    expect(vars['--palette-page']).toBe('255 248 241');
    expect(vars['--palette-main']).toBe('28 25 23');
    expect(vars['--palette-main-hex']).toBe('#1c1917');
    expect(vars['--palette-surface-alt']).toBe('244 237 230');
    expect(vars['--palette-line']).toBe('228 221 215');
    expect(vars['--palette-muted']).toBe('130 125 121');
  });

  it('runs the grays from the page towards the text, so a dark page keeps its gray text readable', () => {
    const vars = paletteVars({ background: '#111111', text: '#eeeeee' });
    expect(vars['--palette-gray-50']).toBe('21 21 21');
    expect(vars['--palette-gray-700']).toBe('183 183 183');
    expect(vars['--palette-gray-950']).toBe('231 231 231');
  });

  it('sets each colour on its own: a secondary background alone changes nothing else', () => {
    expect(paletteVars({ surface: '#fafafa' })).toEqual({ '--palette-surface': '250 250 250' });
    const vars = paletteVars({ background: '#fff8f1', surface: '#ffffff', text: '#1c1917' });
    expect(vars['--palette-page']).toBe('255 248 241');
    expect(vars['--palette-surface']).toBeUndefined();
  });

  it('keeps the default for a colour the scheme leaves out or sends as no hex', () => {
    const vars = paletteVars({ background: '#f2fbf9', text: 'red' });
    expect(vars['--palette-page']).toBe('242 251 249');
    expect(vars['--palette-main']).toBe('35 31 30');
  });
});

describe('paletteCss', () => {
  it('writes the values for light mode only, and nothing when there are none', () => {
    const css = paletteCss({ background: '#000000' });
    expect(css).toMatch(/^html\[data-color-scheme='light'\]\{--palette-page:0 0 0;/);
    expect(css).toContain("@media (prefers-color-scheme: light){html[data-color-scheme='system']{--palette-page:0 0 0;");
    expect(css).not.toContain('dark');
    expect(paletteCss(null)).toBe('');
  });

  it('writes only the numbers it read, never the text it was given', () => {
    expect(paletteCss({ background: '#fff;}body{display:none' })).toBe('');
  });
});

describe('twilight.json identity.colors', () => {
  const { identity } = JSON.parse(
    readFileSync(new URL('../../twilight.json', import.meta.url), 'utf8')
  ) as {
    identity: { colors: { fields: { id: string; value: string }[]; values: { colors: object }[] } };
  };

  it('declares the colours at the values the theme draws with', () => {
    const fields = Object.fromEntries(identity.colors.fields.map((field) => [field.id, field.value]));
    expect(fields).toEqual(PALETTE_DEFAULTS);
  });

  it("starts with a scheme that changes nothing: the store sends it to every store that picked none", () => {
    expect(paletteVars(identity.colors.values[0].colors)).toEqual({});
  });
});
