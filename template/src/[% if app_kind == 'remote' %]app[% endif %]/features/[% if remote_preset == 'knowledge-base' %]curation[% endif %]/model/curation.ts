/** View models of the curation queue. model/ holds types only. */

/** A fact the ontology rejected at extraction (RejectedFactItem), with labels resolved. */
export interface RejectedFact {
  readonly id: number;
  readonly chunkId: number;
  /** What was rejected, e.g. "relation" or "entity". */
  readonly item: string;
  /** Why the ontology rejected it (server text). */
  readonly reason: string;
  /** "name (class)" of each extracted entity. */
  readonly entities: readonly string[];
  /** "subject - relation - object" of each extracted relation. */
  readonly relations: readonly string[];
}

export interface CandidateEntity {
  readonly id: number;
  readonly name: string;
  readonly className: string;
}

/** Two entities that may be the same thing under two names (MergeCandidateItem). */
export interface MergeCandidate {
  readonly id: number;
  readonly entity: CandidateEntity;
  readonly target: CandidateEntity;
  readonly score: number;
  readonly reason: string;
}

/** Message shown under one queue item after a decision failed (e.g. 409 with the ontology's reasons). */
export type ItemErrors = ReadonlyMap<number, string>;
