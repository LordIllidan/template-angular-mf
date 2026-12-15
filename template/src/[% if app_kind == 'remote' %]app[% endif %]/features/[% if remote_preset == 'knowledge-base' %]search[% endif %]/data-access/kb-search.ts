import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { type ApiError, toApiError } from '../../../core/kb-api/api-error';
import { type HitDto, toHit } from '../../../core/kb-api/hit';
import { KB_API_BASE, kbUrl } from '../../../core/kb-api/kb-api';
import type { Answer, AnswerMode, Hit } from '../model/search';

/** API contract (knowledge-base docs/api/openapi.json): AnswerResponse. */
interface AnswerDto {
  readonly answer: string;
  readonly grounded: boolean;
  readonly citations: readonly HitDto[];
}

/** Number of hits requested from POST /api/search (SearchRequest.k, 1..50). */
export const SEARCH_K = 10;

/**
 * Search and grounded answers: POST /api/search and POST /api/answer run in parallel for one query.
 * Only the latest query's results are kept (a slow older answer never replaces a newer one).
 */
@Injectable({ providedIn: 'root' })
export class KbSearch {
  private readonly http = inject(HttpClient);
  private readonly base = inject(KB_API_BASE);
  private run = 0;

  readonly query = signal('');
  readonly hits = signal<readonly Hit[]>([]);
  readonly answer = signal<Answer | null>(null);
  readonly searching = signal(false);
  readonly answering = signal(false);
  readonly searchError = signal<ApiError | null>(null);
  readonly answerError = signal<ApiError | null>(null);

  /** Searches and asks for an answer. Returns false when the query is blank (nothing is sent). */
  async ask(query: string, mode: AnswerMode): Promise<boolean> {
    const trimmed = query.trim();
    if (trimmed === '') {
      return false;
    }
    const run = ++this.run;
    this.query.set(trimmed);
    await Promise.all([this.search(trimmed, run), this.answerFor(trimmed, mode, run)]);
    return true;
  }

  private async search(query: string, run: number): Promise<void> {
    this.searching.set(true);
    this.searchError.set(null);
    try {
      const dtos = await firstValueFrom(
        this.http.post<readonly HitDto[]>(kbUrl(this.base, 'search'), { query, k: SEARCH_K }),
      );
      if (run === this.run) this.hits.set(dtos.map(toHit));
    } catch (error: unknown) {
      if (run === this.run) {
        this.hits.set([]);
        this.searchError.set(toApiError(error));
      }
    } finally {
      if (run === this.run) this.searching.set(false);
    }
  }

  private async answerFor(question: string, mode: AnswerMode, run: number): Promise<void> {
    this.answering.set(true);
    this.answerError.set(null);
    this.answer.set(null);
    try {
      const dto = await firstValueFrom(
        this.http.post<AnswerDto>(kbUrl(this.base, 'answer'), { question, mode }),
      );
      if (run === this.run) {
        this.answer.set({
          text: dto.answer,
          grounded: dto.grounded,
          citations: dto.citations.map(toHit),
        });
      }
    } catch (error: unknown) {
      if (run === this.run) this.answerError.set(toApiError(error));
    } finally {
      if (run === this.run) this.answering.set(false);
    }
  }
}
