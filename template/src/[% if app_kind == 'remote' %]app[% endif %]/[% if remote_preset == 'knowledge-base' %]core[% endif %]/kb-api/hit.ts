/** API contract (knowledge-base docs/api/openapi.json): Hit. Keep in sync with the API. */
export interface HitDto {
  readonly chunk_id: number;
  readonly document_uri: string;
  readonly title: string;
  readonly heading: string;
  readonly content: string;
  readonly score: number;
  readonly channels: readonly string[];
}

/** A passage of a document found by search, cited by an answer or used as evidence of a fact. */
export interface Hit {
  readonly chunkId: number;
  readonly documentUri: string;
  readonly title: string;
  readonly heading: string;
  readonly content: string;
  readonly score: number;
  readonly channels: readonly string[];
}

export function toHit(dto: HitDto): Hit {
  return {
    chunkId: dto.chunk_id,
    documentUri: dto.document_uri,
    title: dto.title.trim() === '' ? dto.document_uri : dto.title,
    heading: dto.heading,
    content: dto.content,
    score: dto.score,
    channels: dto.channels,
  };
}
