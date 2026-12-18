import { pythonRound } from '../services/python-compat.ts';

/** His script's estimate: about 3.6 characters per token for mixed code. */
export const CHARS_PER_TOKEN = 3.6;

export function approxTokens(chars: number): number {
  return pythonRound(chars / CHARS_PER_TOKEN);
}
