/**
 * Words safe to put in a PostgREST filter. Commas, brackets and quotes would
 * break out of the or() expression, and % and * are wildcards there.
 */
export function cleanSearch(query: string) {
  return query.replace(/[,()%*{}"\\.:]/g, ' ').replace(/\s+/g, ' ').trim();
}
