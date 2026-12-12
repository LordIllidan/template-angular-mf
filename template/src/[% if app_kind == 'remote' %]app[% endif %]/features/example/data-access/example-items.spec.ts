import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EXAMPLE_ITEMS_URL, ExampleItems } from './example-items';

const DTO = {
  id: 'a1',
  name: 'Pierwszy',
  status: 'new',
  createdAt: '2026-01-01T10:00:00Z',
  completedAt: null,
};

function setup(): { service: ExampleItems; http: HttpTestingController } {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { service: TestBed.inject(ExampleItems), http: TestBed.inject(HttpTestingController) };
}

async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

describe('ExampleItems', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('loads items and maps them to view models', async () => {
    const { service, http } = setup();
    TestBed.tick();
    http.expectOne(EXAMPLE_ITEMS_URL).flush([DTO]);
    await settle();

    expect(service.all()).toEqual([{ id: 'a1', name: 'Pierwszy', status: 'new' }]);
    expect(service.failed()).toBe(false);
  });

  it('reports a failed load', async () => {
    const { service, http } = setup();
    TestBed.tick();
    http.expectOne(EXAMPLE_ITEMS_URL).flush(null, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(service.failed()).toBe(true);
    expect(service.all()).toEqual([]);
  });

  it('posts the trimmed name and reloads the list', async () => {
    const { service, http } = setup();
    TestBed.tick();
    http.expectOne(EXAMPLE_ITEMS_URL).flush([]);

    const added = service.add('  Nowy  ');
    const post = http.expectOne({ method: 'POST', url: EXAMPLE_ITEMS_URL });
    expect(post.request.body).toEqual({ name: 'Nowy' });
    post.flush({ ...DTO, name: 'Nowy' });

    expect(await added).toBe(true);
    TestBed.tick();
    http.expectOne(EXAMPLE_ITEMS_URL).flush([{ ...DTO, name: 'Nowy' }]);
    await settle();
    expect(service.all().map((item) => item.name)).toEqual(['Nowy']);
  });

  it('does not send blank names', async () => {
    const { service, http } = setup();
    TestBed.tick();
    http.expectOne(EXAMPLE_ITEMS_URL).flush([]);

    expect(await service.add('   ')).toBe(false);
  });
});
