import { iriLabel, iriLocalName } from './iri';

describe('iriLocalName', () => {
  it('takes the part after # or the last /', () => {
    expect(iriLocalName('https://example.com/ontology#worksFor')).toBe('worksFor');
    expect(iriLocalName('https://example.com/ontology/Person')).toBe('Person');
  });

  it('keeps the IRI when it ends with a separator', () => {
    expect(iriLocalName('https://example.com/')).toBe('https://example.com/');
  });
});

describe('iriLabel', () => {
  it('prefers the ontology label, falls back to the local name', () => {
    const labels = new Map([['https://x/o#worksFor', 'pracuje dla']]);
    expect(iriLabel('https://x/o#worksFor', labels)).toBe('pracuje dla');
    expect(iriLabel('https://x/o#partnerOf', labels)).toBe('partnerOf');
  });
});
