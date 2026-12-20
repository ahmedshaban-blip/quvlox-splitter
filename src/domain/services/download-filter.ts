/** What the download tree shows and what All/None act on: one definition, so they agree. */
export function filterPaths(paths: readonly string[], query: string): readonly string[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return paths;
  return paths.filter((path) => path.toLowerCase().includes(needle));
}

/** All adds every path the filter shows; None clears everything, filter or not. */
export function selectAll(picked: ReadonlySet<string>, visible: readonly string[]): ReadonlySet<string> {
  const next = new Set(picked);
  for (const path of visible) next.add(path);
  return next;
}

export function totalBytes(paths: readonly string[], sizes: ReadonlyMap<string, number>): number {
  return paths.reduce((sum, path) => sum + (sizes.get(path) ?? 0), 0);
}
