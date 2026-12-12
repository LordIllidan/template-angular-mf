import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { ExampleItem, ExampleItemStatus } from '../model/example-item';

/** API contract (svc-example, docs/api/openapi.json): ExampleItemResponse. Keep in sync with the API. */
interface ExampleItemDto {
  readonly id: string;
  readonly name: string;
  readonly status: ExampleItemStatus;
  readonly createdAt: string;
  readonly completedAt: string | null;
}

/** Same-origin path: the gateway routes /api to the service (dev: proxy.conf.mjs). */
export const EXAMPLE_ITEMS_URL = '/api/example-items';

function toViewModel(dto: ExampleItemDto): ExampleItem {
  return { id: dto.id, name: dto.name, status: dto.status };
}

/**
 * Data access for example items: HTTP calls, DTO -> view model mapping, loading/error state.
 * Pages read signals; they never call HttpClient themselves.
 */
@Injectable({ providedIn: 'root' })
export class ExampleItems {
  private readonly http = inject(HttpClient);
  private readonly resource = httpResource<readonly ExampleItemDto[]>(() => EXAMPLE_ITEMS_URL, {
    defaultValue: [],
  });

  // value() throws while the resource is in an error state: read it only when it has a value.
  readonly all = computed(() =>
    this.resource.hasValue() ? this.resource.value().map(toViewModel) : [],
  );
  readonly loading = this.resource.isLoading;
  readonly failed = computed(() => this.resource.error() !== undefined);

  /** Creates an item and reloads the list. Returns false when the name is blank (nothing is sent). */
  async add(name: string): Promise<boolean> {
    const trimmed = name.trim();
    if (trimmed === '') {
      return false;
    }
    await firstValueFrom(this.http.post<ExampleItemDto>(EXAMPLE_ITEMS_URL, { name: trimmed }));
    this.resource.reload();
    return true;
  }
}
