/** View models of the search page. model/ holds types and pure functions only. */

/** How the answer is built (AnswerRequest.mode of the knowledge-base API). */
export type AnswerMode = 'auto' | 'local' | 'global';

export const ANSWER_MODES: readonly { readonly value: AnswerMode; readonly label: string }[] = [
  { value: 'auto', label: 'Automatyczny' },
  { value: 'local', label: 'Lokalny: fragmenty i fakty' },
  { value: 'global', label: 'Globalny: przegląd tematów' },
];

/** A passage found by search or cited by an answer. */
export interface Hit {
  readonly chunkId: number;
  readonly documentUri: string;
  readonly title: string;
  readonly heading: string;
  readonly content: string;
  readonly score: number;
  readonly channels: readonly string[];
}

export interface Answer {
  readonly text: string;
  /** False when no cited source supports the answer: the UI must say so. */
  readonly grounded: boolean;
  readonly citations: readonly Hit[];
}

const CHANNEL_LABELS: Readonly<Record<string, string>> = {
  fts: 'pełnotekstowe',
  vector: 'semantyczne',
  graph: 'graf',
  rerank: 'reranking',
};

/** Polish names of the retrieval channels that found a hit, e.g. "pełnotekstowe, semantyczne". */
export function channelsLabel(channels: readonly string[]): string {
  return channels.map((channel) => CHANNEL_LABELS[channel] ?? channel).join(', ');
}

/** Relevance score with two decimals (RRF scores are small fractions). */
export function scoreLabel(score: number): string {
  return score.toFixed(score >= 0.01 || score === 0 ? 2 : 4);
}
