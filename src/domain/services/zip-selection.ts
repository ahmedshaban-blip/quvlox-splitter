/**
 * "Download as-is": the ticked files and folders, original bytes, repo-relative paths.
 * A ticked folder takes everything under it; a file inside a ticked folder is not
 * counted twice; the zip mirrors the repository layout so extracting it matches the repo.
 */
export interface ZipPlan {
  readonly paths: readonly string[];
  readonly entries: ReadonlyMap<string, string>;
}

export function planZip(paths: readonly string[], picked: Iterable<string>): ZipPlan {
  const chosen = new Set<string>();
  const folderRoots: string[] = [];
  for (const item of picked) {
    if (paths.includes(item)) {
      chosen.add(item);
    } else {
      folderRoots.push(item);
    }
  }
  for (const root of folderRoots) {
    const prefix = `${root}/`;
    for (const path of paths) {
      if (path.startsWith(prefix)) chosen.add(path);
    }
  }
  const ordered = [...chosen].sort();
  const entries = new Map<string, string>();
  for (const path of ordered) entries.set(path, path);
  return { paths: ordered, entries };
}
