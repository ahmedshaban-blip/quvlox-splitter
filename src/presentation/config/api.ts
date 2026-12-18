/** Unset means same origin, which is what Vercel serves. Set means an absolute base, which is what Pages needs. */
export function apiBaseUrl(): string {
  return import.meta.env.VITE_API_BASE ?? '';
}
