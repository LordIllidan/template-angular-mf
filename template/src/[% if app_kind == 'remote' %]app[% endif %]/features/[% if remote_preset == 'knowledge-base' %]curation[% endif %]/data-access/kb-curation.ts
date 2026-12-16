import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { type ApiError, toApiError } from '../../../core/kb-api/api-error';
import { KB_API_BASE, kbUrl } from '../../../core/kb-api/kb-api';
import { iriLocalName } from '../../../shared/text/iri';
import type { CandidateEntity, MergeCandidate, RejectedFact } from '../model/curation';

/** API contract (knowledge-base docs/api/openapi.json): RejectedFactItem, MergeCandidateItem. */
interface RejectedFactDto {
  readonly id: number;
  readonly chunk_id: number;
  readonly item: string;
  readonly reason: string;
  readonly entities: readonly (readonly string[])[];
  readonly relations: readonly (readonly string[])[];
}
interface EntityDto {
  readonly id: number;
  readonly name: string;
  readonly class_iri: string;
}
interface MergeCandidateDto {
  readonly id: number;
  readonly entity: EntityDto;
  readonly target: EntityDto;
  readonly score: number;
  readonly reason: string;
}

export type Decision = 'accept' | 'dismiss' | 'merge' | 'reject';

/** Outcome of a curator's decision: a success message, or the API error to show at the item. */
export type DecisionResult =
  | { readonly ok: true; readonly message: string }
  | { readonly ok: false; readonly error: ApiError };

const SUCCESS: Readonly<Record<Decision, string>> = {
  accept: 'Fakt zaakceptowany i zapisany w grafie.',
  dismiss: 'Fakt odrzucony.',
  merge: 'Encje scalone.',
  reject: 'Kandydat do scalenia odrzucony.',
};

const PATHS: Readonly<Record<Decision, string>> = {
  accept: 'curation/rejected-facts/{id}/accept',
  dismiss: 'curation/rejected-facts/{id}/dismiss',
  merge: 'curation/merge-candidates/{id}/merge',
  reject: 'curation/merge-candidates/{id}/reject',
};

function toRejectedFact(dto: RejectedFactDto): RejectedFact {
  return {
    id: dto.id,
    chunkId: dto.chunk_id,
    item: dto.item,
    reason: dto.reason,
    entities: dto.entities.map(([name = '', cls = '']) => `${name} (${iriLocalName(cls)})`),
    relations: dto.relations.map(
      ([subject = '', relation = '', object = '']) =>
        `${subject} – ${iriLocalName(relation)} – ${object}`,
    ),
  };
}

const toEntity = (dto: EntityDto): CandidateEntity => ({
  id: dto.id,
  name: dto.name,
  className: iriLocalName(dto.class_iri),
});

/**
 * Curation queue (scope kb.curate): open rejected facts and merge candidates, and the decisions on them.
 * Every successful decision reloads its list; failures (409 when the ontology still rejects a fact,
 * 404 when someone decided first) are returned so the page shows them at the item.
 */
@Injectable({ providedIn: 'root' })
export class KbCuration {
  private readonly http = inject(HttpClient);
  private readonly base = inject(KB_API_BASE);
  private readonly factsResource = httpResource<readonly RejectedFactDto[]>(
    () => ({ url: kbUrl(this.base, 'curation/rejected-facts'), params: { status: 'open' } }),
    { defaultValue: [] },
  );
  private readonly candidatesResource = httpResource<readonly MergeCandidateDto[]>(
    () => ({ url: kbUrl(this.base, 'curation/merge-candidates'), params: { status: 'open' } }),
    { defaultValue: [] },
  );

  readonly facts = computed(() =>
    this.factsResource.hasValue() ? this.factsResource.value().map(toRejectedFact) : [],
  );
  readonly factsLoading = this.factsResource.isLoading;
  readonly factsError = computed(() => {
    const error = this.factsResource.error();
    return error === undefined ? null : toApiError(error);
  });
  readonly candidates = computed(() =>
    this.candidatesResource.hasValue() ? this.candidatesResource.value().map(toEntityPair) : [],
  );
  readonly candidatesLoading = this.candidatesResource.isLoading;
  readonly candidatesError = computed(() => {
    const error = this.candidatesResource.error();
    return error === undefined ? null : toApiError(error);
  });

  async decide(decision: Decision, id: number): Promise<DecisionResult> {
    const url = kbUrl(this.base, PATHS[decision].replace('{id}', String(id)));
    try {
      await firstValueFrom(this.http.post(url, null));
    } catch (error: unknown) {
      return { ok: false, error: toApiError(error) };
    }
    if (decision === 'accept' || decision === 'dismiss') {
      this.factsResource.reload();
    } else {
      this.candidatesResource.reload();
    }
    return { ok: true, message: SUCCESS[decision] };
  }
}

function toEntityPair(dto: MergeCandidateDto): MergeCandidate {
  return {
    id: dto.id,
    entity: toEntity(dto.entity),
    target: toEntity(dto.target),
    score: dto.score,
    reason: dto.reason,
  };
}
