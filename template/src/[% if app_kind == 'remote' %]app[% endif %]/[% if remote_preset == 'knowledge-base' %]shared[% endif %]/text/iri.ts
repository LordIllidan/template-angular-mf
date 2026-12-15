/** Last segment of an IRI (after `#` or the last `/`), e.g. `https://x/ontology#worksFor` -> `worksFor`. */
export function iriLocalName(iri: string): string {
  const cut = Math.max(iri.lastIndexOf('#'), iri.lastIndexOf('/'));
  const name = iri.slice(cut + 1);
  return name === '' ? iri : name;
}

/** Looks up a label of an ontology IRI; falls back to the IRI's local name. */
export function iriLabel(iri: string, labels: ReadonlyMap<string, string>): string {
  return labels.get(iri) ?? iriLocalName(iri);
}
