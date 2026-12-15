/** View model of an example item. model/ holds types and pure functions only. */
export interface ExampleItem {
  readonly id: string;
  readonly name: string;
  readonly status: ExampleItemStatus;
}

export type ExampleItemStatus = 'new' | 'done';

/** Polish label shown in the UI for a status. */
export function statusLabel(status: ExampleItemStatus): string {
  return status === 'done' ? 'Zrobione' : 'Nowe';
}
