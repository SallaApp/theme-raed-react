import { describe, it, expect } from 'vitest';
import { htmlToText, reviewSchema } from '../../app/lib/storeReviews';

describe('htmlToText', () => {
  it('keeps a space between paragraphs, line breaks and list items', () => {
    expect(htmlToText('<p>Great quality</p><p>Fast shipping</p>')).toBe(
      'Great quality Fast shipping'
    );
    expect(htmlToText('one<br>two<ul><li>three</li><li>four</li></ul>')).toBe(
      'one two three four'
    );
  });

  it('returns text, never markup', () => {
    expect(htmlToText('<b>bold</b> &amp; <img src=x onerror="alert(1)">plain')).toBe(
      'bold & plain'
    );
  });
});

describe('reviewSchema', () => {
  const store = { name: 'Store', url: 'https://store.test' };

  it('describes the store reviews and their average rating', () => {
    const schema = JSON.parse(
      reviewSchema(
        [
          { name: 'A', text: 'good', stars: 5 },
          { name: 'B', text: 'ok', stars: 3 },
        ],
        store
      )
    );
    expect(schema['@type']).toBe('Store');
    expect(schema.name).toBe('Store');
    expect(schema.review).toHaveLength(2);
    expect(schema.review[0]).toMatchObject({
      author: { name: 'A' },
      reviewBody: 'good',
      reviewRating: { ratingValue: 5 },
    });
    expect(schema.aggregateRating).toEqual({
      '@type': 'AggregateRating',
      ratingValue: 4,
      reviewCount: 2,
    });
  });

  it('leaves unrated reviews out of the rating', () => {
    const schema = JSON.parse(reviewSchema([{ name: 'A', text: 'hi', stars: 0 }], store));
    expect(schema.review[0].reviewRating).toBeUndefined();
    expect(schema.aggregateRating).toBeUndefined();
  });

  it('cannot close the script tag it is written into', () => {
    const json = reviewSchema([{ name: 'A', text: '</script><script>alert(1)', stars: 5 }], store);
    expect(json).not.toContain('<');
    expect(JSON.parse(json).review[0].reviewBody).toBe('</script><script>alert(1)');
  });
});
