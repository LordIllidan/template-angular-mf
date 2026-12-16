import { entitiesOf, type Subgraph, toFacts, validityLabel } from './graph';

const anna = { id: 1, name: 'Anna Kowalska', classIri: 'https://x/o#Person' };
const acme = { id: 2, name: 'Acme Polska', classIri: 'https://x/o#Organization' };
const beta = { id: 3, name: 'Beta S.A.', classIri: 'https://x/o#Organization' };

const GRAPH: Subgraph = {
  seeds: [anna],
  entities: [anna, acme],
  relations: [
    {
      id: 10,
      relationIri: 'https://x/o#worksFor',
      subjectId: 1,
      objectId: 2,
      validFrom: '2021-03-01',
      validTo: null,
      evidenceChunkIds: [100, 404],
    },
    {
      id: 11,
      relationIri: 'https://x/o#worksFor',
      subjectId: 1,
      objectId: 3,
      validFrom: null,
      validTo: null,
      evidenceChunkIds: [],
    },
  ],
  evidence: [{ chunkId: 100, title: 'Umowa', heading: 'Strony', content: 'Anna pracuje w Acme.' }],
};

describe('graph model', () => {
  it('turns relations into facts with labels, validity and the evidence that exists', () => {
    const facts = toFacts(GRAPH, (iri) => (iri.endsWith('worksFor') ? 'pracuje dla' : iri));
    expect(facts).toEqual([
      {
        id: 10,
        subject: anna,
        relation: 'pracuje dla',
        object: acme,
        validity: 'od 2021-03-01',
        evidence: [GRAPH.evidence[0]],
      },
    ]);
  });

  it('lists each entity once, seeds first', () => {
    expect(entitiesOf({ ...GRAPH, entities: [acme, anna, beta] }).map((e) => e.id)).toEqual([
      1, 2, 3,
    ]);
  });

  it('describes validity periods in Polish', () => {
    expect(validityLabel('2018-01-01', '2021-02-28')).toBe('od 2018-01-01 do 2021-02-28');
    expect(validityLabel('2018-01-01', null)).toBe('od 2018-01-01');
    expect(validityLabel(null, '2021-02-28')).toBe('do 2021-02-28');
    expect(validityLabel(null, null)).toBeNull();
  });
});
