import { highlight, queryTerms, snippet } from './highlight';

describe('queryTerms', () => {
  it('returns distinct lower-case words of at least 3 letters (Polish letters included)', () => {
    expect(queryTerms('Gdzie pracuje Anna i ANNA? Łódź')).toEqual([
      'gdzie',
      'pracuje',
      'anna',
      'łódź',
    ]);
  });
});

describe('highlight', () => {
  it('marks every occurrence of any term, case-insensitive', () => {
    expect(highlight('Anna pracuje dla Acme. anna!', ['anna', 'acme'])).toEqual([
      { text: 'Anna', match: true },
      { text: ' pracuje dla ', match: false },
      { text: 'Acme', match: true },
      { text: '. ', match: false },
      { text: 'anna', match: true },
      { text: '!', match: false },
    ]);
  });

  it('treats regex characters in terms literally', () => {
    expect(highlight('a+b (c)', ['a+b', '(c)'])).toEqual([
      { text: 'a+b', match: true },
      { text: ' ', match: false },
      { text: '(c)', match: true },
    ]);
  });

  it('returns the text unmarked without terms, and nothing for empty text', () => {
    expect(highlight('tekst', [])).toEqual([{ text: 'tekst', match: false }]);
    expect(highlight('', [])).toEqual([]);
  });
});

describe('snippet', () => {
  const long = `${'początek '.repeat(40)}Acme Polska produkuje czujniki ${'koniec '.repeat(40)}`;

  it('keeps short text whole, with whitespace collapsed', () => {
    expect(snippet('  krótki\n tekst ', ['tekst'])).toBe('krótki tekst');
  });

  it('cuts long text around the first term, with ellipses', () => {
    const result = snippet(long, ['acme'], 60);
    expect(result).toContain('Acme Polska');
    expect(result.startsWith('…')).toBe(true);
    expect(result.endsWith('…')).toBe(true);
    expect(result.length).toBeLessThanOrEqual(62);
  });

  it('starts at the beginning when no term occurs', () => {
    const result = snippet(long, ['brak'], 60);
    expect(result.startsWith('początek')).toBe(true);
    expect(result.endsWith('…')).toBe(true);
  });
});
