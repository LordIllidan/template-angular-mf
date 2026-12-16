/** View models of the graph explorer. model/ holds types and pure functions only. */

export interface Entity {
  readonly id: number;
  readonly name: string;
  readonly classIri: string;
}

/** A passage that states a fact (a search hit of the knowledge-base API). */
interface Evidence {
  readonly chunkId: number;
  readonly title: string;
  readonly heading: string;
  readonly content: string;
}

interface Relation {
  readonly id: number;
  readonly relationIri: string;
  readonly subjectId: number;
  readonly objectId: number;
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly evidenceChunkIds: readonly number[];
}

/** SubgraphResponse of POST /api/graph/expand and GET /api/graph/paths. */
export interface Subgraph {
  readonly seeds: readonly Entity[];
  readonly entities: readonly Entity[];
  readonly relations: readonly Relation[];
  readonly evidence: readonly Evidence[];
}

/** One relation as a sentence: subject - relation label - object, with validity and evidence. */
export interface Fact {
  readonly id: number;
  readonly subject: Entity;
  readonly relation: string;
  readonly object: Entity;
  /** Polish validity period, e.g. "od 2021-03-01", or null for relations that are not temporal. */
  readonly validity: string | null;
  readonly evidence: readonly Evidence[];
}

/** Query of the neighbourhood (ExpandRequest): by text or by entity ids. */
export interface ExpandQuery {
  readonly query: string;
  readonly entityIds: readonly number[];
  readonly hops: number;
  /** YYYY-MM-DD, or null for all relations regardless of their validity. */
  readonly asOf: string | null;
}

export interface PathQuery {
  readonly fromId: number;
  readonly toId: number;
  readonly maxHops: number;
}

export const HOP_OPTIONS: readonly number[] = [1, 2, 3];

/** Polish validity period of a temporal relation. */
export function validityLabel(validFrom: string | null, validTo: string | null): string | null {
  if (validFrom !== null && validTo !== null) return `od ${validFrom} do ${validTo}`;
  if (validFrom !== null) return `od ${validFrom}`;
  if (validTo !== null) return `do ${validTo}`;
  return null;
}

/** Relations of a subgraph as facts; relations whose ends are not in the subgraph are skipped. */
export function toFacts(graph: Subgraph, relationLabel: (iri: string) => string): Fact[] {
  const entities = new Map(graph.entities.map((entity) => [entity.id, entity]));
  for (const seed of graph.seeds) entities.set(seed.id, seed);
  const evidence = new Map(graph.evidence.map((item) => [item.chunkId, item]));
  return graph.relations.flatMap((relation) => {
    const subject = entities.get(relation.subjectId);
    const object = entities.get(relation.objectId);
    if (subject === undefined || object === undefined) return [];
    return [
      {
        id: relation.id,
        subject,
        relation: relationLabel(relation.relationIri),
        object,
        validity: validityLabel(relation.validFrom, relation.validTo),
        evidence: relation.evidenceChunkIds.flatMap((id) => evidence.get(id) ?? []),
      },
    ];
  });
}

/** Entities of a subgraph (seeds first), each once, for choosing path ends. */
export function entitiesOf(graph: Subgraph): Entity[] {
  const seen = new Map<number, Entity>();
  for (const entity of [...graph.seeds, ...graph.entities]) {
    if (!seen.has(entity.id)) seen.set(entity.id, entity);
  }
  return [...seen.values()];
}
