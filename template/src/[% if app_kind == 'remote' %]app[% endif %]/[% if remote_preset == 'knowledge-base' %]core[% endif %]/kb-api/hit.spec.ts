import { toHit } from './hit';

const DTO = {
  chunk_id: 7,
  document_uri: 'file:///docs/umowa.md',
  title: 'Umowa ramowa',
  heading: 'Strony umowy',
  content: 'Acme Polska zatrudnia Annę Kowalską.',
  score: 0.42,
  channels: ['fts', 'vector'],
};

describe('toHit', () => {
  it('maps the API hit to the view model', () => {
    expect(toHit(DTO)).toEqual({
      chunkId: 7,
      documentUri: 'file:///docs/umowa.md',
      title: 'Umowa ramowa',
      heading: 'Strony umowy',
      content: 'Acme Polska zatrudnia Annę Kowalską.',
      score: 0.42,
      channels: ['fts', 'vector'],
    });
  });

  it('falls back to the document URI when the title is empty', () => {
    expect(toHit({ ...DTO, title: ' ' }).title).toBe('file:///docs/umowa.md');
  });
});
