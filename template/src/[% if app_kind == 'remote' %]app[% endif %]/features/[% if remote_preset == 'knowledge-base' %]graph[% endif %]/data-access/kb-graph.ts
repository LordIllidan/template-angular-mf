import { HttpClient, HttpParams, httpResource } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { type ApiError, toApiError } from '../../../core/kb-api/api-error';
import { type HitDto, toHit } from '../../../core/kb-api/hit';
import { KB_API_BASE, kbUrl } from '../../../core/kb-api/kb-api';
import { iriLabel } from '../../../shared/text/iri';
import {
  type Entity,
  entitiesOf,
  type ExpandQuery,
  type Fact,
  type PathQuery,
  type Subgraph,
  toFacts,
} from '../model/graph';

/** API contract (knowledge-base docs/api/openapi.json): Entity, Relation, SubgraphResponse, OntologyResponse. */
interface EntityDto {
  readonly id: number;
  readonly name: string;
  readonly class_iri: string;
}
interface RelationDto {
  readonly id: number;
  readonly relation_iri: string;
  readonly subject_id: number;
  readonly object_id: number;
  readonly evidence_chunk_ids: readonly number[];
  readonly valid_from?: string | null;
  readonly valid_to?: string | null;
}
interface SubgraphDto {
  readonly seeds: readonly EntityDto[];
  readonly entities: readonly EntityDto[];
  readonly relations: readonly RelationDto[];
  readonly evidence: readonly HitDto[];
}
interface OntologyItemDto {
  readonly iri: string;
  readonly label_pl: string;
}
interface OntologyDto {
  readonly classes: readonly OntologyItemDto[];
  readonly relations: readonly OntologyItemDto[];
}

/** Facts returned per neighbourhood request (ExpandRequest.limit, 1..200). */
export const EXPAND_LIMIT = 100;

const toEntity = (dto: EntityDto): Entity => ({
  id: dto.id,
  name: dto.name,
  classIri: dto.class_iri,
});

function toSubgraph(dto: SubgraphDto): Subgraph {
  return {
    seeds: dto.seeds.map(toEntity),
    entities: dto.entities.map(toEntity),
    relations: dto.relations.map((r) => ({
      id: r.id,
      relationIri: r.relation_iri,
      subjectId: r.subject_id,
      objectId: r.object_id,
      validFrom: r.valid_from ?? null,
      validTo: r.valid_to ?? null,
      evidenceChunkIds: r.evidence_chunk_ids,
    })),
    evidence: dto.evidence.map(toHit),
  };
}

/** Graph exploration: neighbourhood of entities (POST /api/graph/expand) and paths (GET /api/graph/paths). */
@Injectable({ providedIn: 'root' })
export class KbGraph {
  private readonly http = inject(HttpClient);
  private readonly base = inject(KB_API_BASE);
  private readonly ontology = httpResource<OntologyDto>(() => kbUrl(this.base, 'ontology'));
  private readonly graph = signal<Subgraph | null>(null);
  private readonly pathGraphs = signal<readonly Subgraph[] | null>(null);
  private asOf: string | null = null;

  /** Polish labels of ontology classes and relations (IRI local names until the ontology loads). */
  private readonly labels = computed(() => {
    const ontology = this.ontology.hasValue() ? this.ontology.value() : undefined;
    const items = ontology === undefined ? [] : [...ontology.classes, ...ontology.relations];
    return new Map(items.map((item) => [item.iri, item.label_pl]));
  });

  readonly loading = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly seeds = computed(() => this.graph()?.seeds ?? []);
  readonly entities = computed(() => {
    const graph = this.graph();
    return graph === null ? [] : entitiesOf(graph);
  });
  readonly facts = computed(() => this.factsOf(this.graph()));
  /** Shown once a neighbourhood was loaded (empty result included). */
  readonly loaded = computed(() => this.graph() !== null);
  readonly paths = computed(() => this.pathGraphs()?.map((graph) => this.factsOf(graph)) ?? null);
  readonly pathsLoading = signal(false);
  readonly pathsError = signal<ApiError | null>(null);

  classLabel(iri: string): string {
    return iriLabel(iri, this.labels());
  }

  async expand(query: ExpandQuery): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.pathGraphs.set(null);
    this.asOf = query.asOf;
    const body = {
      query: query.query.trim(),
      entity_ids: query.entityIds,
      hops: query.hops,
      relations: [],
      limit: EXPAND_LIMIT,
      as_of: query.asOf,
    };
    try {
      const dto = await firstValueFrom(
        this.http.post<SubgraphDto>(kbUrl(this.base, 'graph/expand'), body),
      );
      this.graph.set(toSubgraph(dto));
    } catch (error: unknown) {
      this.graph.set(null);
      this.error.set(toApiError(error));
    } finally {
      this.loading.set(false);
    }
  }

  /** Paths between two entities, as of the date of the current neighbourhood. */
  async findPaths(query: PathQuery): Promise<void> {
    this.pathsLoading.set(true);
    this.pathsError.set(null);
    let params = new HttpParams()
      .set('from', query.fromId)
      .set('to', query.toId)
      .set('max_hops', query.maxHops);
    if (this.asOf !== null) params = params.set('as_of', this.asOf);
    try {
      const dtos = await firstValueFrom(
        this.http.get<readonly SubgraphDto[]>(kbUrl(this.base, 'graph/paths'), { params }),
      );
      this.pathGraphs.set(dtos.map(toSubgraph));
    } catch (error: unknown) {
      this.pathGraphs.set(null);
      this.pathsError.set(toApiError(error));
    } finally {
      this.pathsLoading.set(false);
    }
  }

  private factsOf(graph: Subgraph | null): Fact[] {
    const labels = this.labels();
    return graph === null ? [] : toFacts(graph, (iri) => iriLabel(iri, labels));
  }
}
