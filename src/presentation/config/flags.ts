/**
 * Private repositories are on: the token goes to GitHub through our Worker for
 * the length of one request. Never stored, never logged, never in a URL.
 * Set VITE_ENABLE_PRIVATE_REPOS=false to hide the field again.
 */
export const ENABLE_PRIVATE_REPOS = import.meta.env.VITE_ENABLE_PRIVATE_REPOS !== 'false';
