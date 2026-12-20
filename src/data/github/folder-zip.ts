import { listingUnder, parseFolderUrl } from '../../domain/services/folder-url.ts';
import { planZip } from '../../domain/services/zip-selection.ts';
import { createZip } from '../zip/zip-writer.ts';
import { ApiUnavailable, defaultBranchOf, fetchRawFile, listTree, mapLimit, type TreeEntry } from './github-api.ts';
import { describeStatus } from './http-errors.ts';

export interface ZipResult {
  readonly blob: Blob;
  readonly fileName: string;
  readonly files: number;
  readonly bytes: number;
}

export interface ZipProgress {
  /** Shown on the button when a stage has no per-file steps to count. */
  readonly note?: string;
  readonly done: number;
  readonly total: number;
}

const CONCURRENCY = 8;

function slug(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'repo';
}

/** Zip exactly these paths, original bytes, repo-relative names. */
export async function fetchSelectionZip(
  owner: string,
  name: string,
  commit: string,
  paths: readonly string[],
  fileName: string,
  onProgress: (progress: ZipProgress) => void = () => {},
  signal?: AbortSignal,
): Promise<ZipResult> {
  let done = 0;
  onProgress({ done, total: paths.length });
  const bodies = await mapLimit(paths, CONCURRENCY, async (path) => {
    const bytes = await fetchRawFile(owner, name, commit, path, signal);
    done += 1;
    onProgress({ done, total: paths.length });
    return bytes;
  });
  const entries = paths.map((path, index) => ({ name: path, bytes: bodies[index] as Uint8Array }));
  const zipped = await createZip(entries);
  const bytes = entries.reduce((sum, entry) => sum + entry.bytes.length, 0);
  return { blob: new Blob([zipped as BlobPart], { type: 'application/zip' }), fileName, files: paths.length, bytes };
}

export interface LinkListing {
  readonly owner: string;
  readonly name: string;
  readonly commit: string;
  readonly branch: string;
  readonly folder: string | null;
  readonly paths: readonly string[];
  /** Path to size, so the tree can show real sizes instead of zeros. */
  readonly sizes: ReadonlyMap<string, number>;
}

/**
 * The download-directory behaviour: probe the branch longest-first until one answers,
 * the rest of the URL is the folder, and the whole tree comes back so several folders
 * and files can be ticked before anything is zipped.
 */
export async function listFromLink(url: string, signal?: AbortSignal, token?: string): Promise<LinkListing> {
  const target = parseFolderUrl(url);
  let branch = '';
  let listing: { commit: string; files: readonly TreeEntry[] } | null = null;

  if (target.branchCandidates.length === 0) {
    branch = await defaultBranchOf(target.owner, target.name, token, signal);
    listing = await listTree(target.owner, target.name, branch, token, signal);
  } else {
    for (const candidate of target.branchCandidates) {
      try {
        listing = await listTree(target.owner, target.name, candidate, token, signal);
        branch = candidate;
        break;
      } catch (error) {
        // Only "no such branch" moves on to the next candidate; a refused or
        // rate-limited request is the real answer and must reach the card.
        if (!(error instanceof ApiUnavailable) || error.status !== 404) throw error;
      }
    }
    // Every candidate 404'd. That is also what GitHub says for a private repository
    // the request cannot see, so the message has to mention the token.
    if (!listing) throw new ApiUnavailable(describeStatus(404, Boolean(token)), 404);
  }

  const allPaths = listing.files.map((entry) => entry.path);
  const allSizes = new Map(listing.files.map((entry) => [entry.path, entry.size]));
  const remainder = target.remainder;
  const folder = remainder && remainder.length > branch.length ? remainder.slice(branch.length + 1) : null;
  if (folder && allPaths.includes(folder)) {
    throw new ApiUnavailable('That link points at a file. Paste the folder it lives in, or open the repository link.', 400);
  }
  const narrowed = listingUnder(allPaths, allSizes, folder === '' ? null : folder);
  if (narrowed === null) {
    throw new ApiUnavailable('That folder is not in that branch. Check the path in the link.', 404);
  }
  return {
    owner: target.owner,
    name: target.name,
    commit: listing.commit,
    branch,
    folder: folder === '' ? null : folder,
    paths: narrowed.paths,
    sizes: narrowed.sizes,
  };
}

/** A folder or repository link straight to one zip, for the paste-and-enter path. */
export async function fetchLinkZip(
  url: string,
  onProgress: (progress: ZipProgress) => void = () => {},
  signal?: AbortSignal,
): Promise<ZipResult & { branch: string; folder: string | null }> {
  const listing = await listFromLink(url, signal);
  const picked = listing.folder ? [listing.folder] : listing.paths;
  const plan = planZip(listing.paths, picked);
  if (plan.paths.length === 0) throw new ApiUnavailable('Nothing to download under that link.', 404);
  const name = listing.folder ? `${listing.name}-${slug(listing.folder.split('/').pop() ?? 'folder')}.zip` : `${slug(listing.name)}.zip`;
  const result = await fetchSelectionZip(listing.owner, listing.name, listing.commit, plan.paths, name, onProgress, signal);
  return { ...result, branch: listing.branch, folder: listing.folder };
}
