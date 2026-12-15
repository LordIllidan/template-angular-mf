import { ANSWER_MODES, channelsLabel, scoreLabel } from './search';

describe('search model', () => {
  it('offers the three answer modes of the API, auto first', () => {
    expect(ANSWER_MODES.map((mode) => mode.value)).toEqual(['auto', 'local', 'global']);
  });

  it('names known retrieval channels in Polish and keeps unknown ones', () => {
    expect(channelsLabel(['fts', 'vector', 'custom'])).toBe('pełnotekstowe, semantyczne, custom');
  });

  it('formats scores, with more precision for tiny RRF scores', () => {
    expect(scoreLabel(0.5)).toBe('0.50');
    expect(scoreLabel(0.0163)).toBe('0.02');
    expect(scoreLabel(0.0042)).toBe('0.0042');
    expect(scoreLabel(0)).toBe('0.00');
  });
});
