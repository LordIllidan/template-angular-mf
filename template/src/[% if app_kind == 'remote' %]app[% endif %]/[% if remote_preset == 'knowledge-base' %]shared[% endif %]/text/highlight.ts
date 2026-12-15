/** A piece of text; `match` pieces are shown highlighted (<mark>). */
export interface TextSegment {
  readonly text: string;
  readonly match: boolean;
}

/** Words shorter than this are not highlighted (prepositions, conjunctions). */
const MIN_TERM_LENGTH = 3;

/** Distinct search terms of a query, lower case, in order of appearance. */
export function queryTerms(query: string): readonly string[] {
  const words = query
    .toLocaleLowerCase('pl')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= MIN_TERM_LENGTH);
  return [...new Set(words)];
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function termPattern(terms: readonly string[]): RegExp | null {
  const usable = terms.filter((term) => term.length > 0).map(escapeRegExp);
  return usable.length === 0 ? null : new RegExp(`(${usable.join('|')})`, 'giu');
}

/** Splits `text` into plain and matching segments (case-insensitive, any term). */
export function highlight(text: string, terms: readonly string[]): readonly TextSegment[] {
  const pattern = termPattern(terms);
  if (pattern === null) {
    return text === '' ? [] : [{ text, match: false }];
  }
  // split() with a capturing group puts the matches at the odd indexes.
  return text
    .split(pattern)
    .map((part, index) => ({ text: part, match: index % 2 === 1 }))
    .filter((segment) => segment.text !== '');
}

/**
 * At most `max` characters of `text` around the first occurrence of a term (or its start),
 * with an ellipsis where text was cut.
 */
export function snippet(text: string, terms: readonly string[], max = 280): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) {
    return clean;
  }
  const lower = clean.toLocaleLowerCase('pl');
  const hits = terms.map((term) => lower.indexOf(term)).filter((index) => index >= 0);
  const first = hits.length === 0 ? 0 : Math.min(...hits);
  const start = Math.max(0, Math.min(first - Math.floor(max / 3), clean.length - max));
  const end = start + max;
  return `${start > 0 ? '…' : ''}${clean.slice(start, end).trim()}${end < clean.length ? '…' : ''}`;
}
